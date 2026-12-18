"""Serve runner tests: handshake shape, stdout purity, token refusal, watchdog."""

import json
import os
import queue
import subprocess
import sys
import threading
import time
from pathlib import Path

import httpx
import pytest

from app import __version__, serve
from app.core.config import Settings
from app.serve import (
    bind_socket,
    parent_pid_from_env,
    pid_is_alive,
    ready_line,
    resolve_port,
    startup_error,
    watch_parent,
)

ENGINE_DIR = Path(__file__).resolve().parents[1]
TOKEN = "test-token-123"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


def _child_env(data_dir: Path, **extra: str) -> dict[str, str]:
    env = {name: value for name, value in os.environ.items() if not name.startswith("JEQ_")}
    env.update(
        {
            "JEQ_ENGINE_TOKEN": TOKEN,
            "JEQ_DATA_DIR": str(data_dir),
            "JEQ_PORT": "0",
            **extra,
        }
    )
    return env


def _drain(stream, sink: queue.Queue) -> None:
    try:
        for line in stream:
            sink.put(line)
    finally:
        sink.put(None)


def _start_engine(data_dir: Path, **extra_env: str):
    process = subprocess.Popen(
        [sys.executable, "-m", "app.serve"],
        cwd=ENGINE_DIR,
        env=_child_env(data_dir, **extra_env),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    stdout: queue.Queue[str | None] = queue.Queue()
    stderr: queue.Queue[str | None] = queue.Queue()
    threading.Thread(target=_drain, args=(process.stdout, stdout), daemon=True).start()
    threading.Thread(target=_drain, args=(process.stderr, stderr), daemon=True).start()
    return process, stdout, stderr


def _collect(sink: queue.Queue, timeout: float = 5.0) -> list[str]:
    lines: list[str] = []
    while True:
        try:
            item = sink.get(timeout=timeout)
        except queue.Empty:
            break
        if item is None:
            break
        lines.append(item)
    return lines


def _stop(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.kill()
        process.wait(timeout=10)


def test_serve_handshake_auth_and_graceful_shutdown(tmp_path) -> None:
    data_dir = tmp_path / "data"
    process, stdout, stderr = _start_engine(data_dir)
    try:
        try:
            first_line = stdout.get(timeout=20)
        except queue.Empty:
            _stop(process)
            pytest.fail(f"no ready line; stderr was:\n{''.join(_collect(stderr))}")
        assert first_line is not None

        ready = json.loads(first_line)
        assert ready["event"] == "ready"
        assert ready["version"] == __version__
        # The uv venv launcher on Windows is a shim, so the server's own pid may
        # differ from Popen.pid; the handshake must name a live process.
        assert isinstance(ready["pid"], int)
        assert ready["pid"] > 0
        assert pid_is_alive(ready["pid"])
        assert set(ready) == {"event", "port", "version", "pid"}
        assert first_line == json.dumps(ready, separators=(",", ":")) + "\n"

        port = ready["port"]
        assert isinstance(port, int)
        assert 0 < port < 65536

        base = f"http://127.0.0.1:{port}"
        with httpx.Client(timeout=5.0) as client:
            health = client.get(f"{base}/health")
            assert health.status_code == 200
            assert health.json() == {
                "status": "ok",
                "service": "jeq-engine",
                "version": "0.1.0",
            }

            unauthorized = client.get(f"{base}/api/v1/settings")
            assert unauthorized.status_code == 401
            assert unauthorized.json()["error"]["code"] == "unauthorized"

            settings = client.get(f"{base}/api/v1/settings", headers=AUTH)
            assert settings.status_code == 200
            assert settings.json()["theme"] == "system"
            assert settings.json()["workspace_root"] == str(data_dir / "workspace")

            patched = client.patch(
                f"{base}/api/v1/settings", headers=AUTH, json={"theme": "light"}
            )
            assert patched.status_code == 200
            assert patched.json()["theme"] == "light"

            rejected = client.patch(
                f"{base}/api/v1/settings", headers=AUTH, json={"api_key": "sk-nope"}
            )
            assert rejected.status_code == 422
            assert rejected.json()["error"]["code"] == "validation_failed"

            started = time.monotonic()
            shutdown = client.post(f"{base}/api/v1/engine/shutdown", headers=AUTH)
            assert shutdown.status_code == 202
            assert shutdown.json() == {"status": "shutting_down"}

        assert (data_dir / "config.json").exists()
        assert "sk-nope" not in (data_dir / "config.json").read_text(encoding="utf-8")

        assert process.wait(timeout=10) == 0
        assert time.monotonic() - started < 5
        assert not pid_is_alive(ready["pid"])
    finally:
        _stop(process)

    assert _collect(stdout) == [], "stdout must carry the ready line and nothing else"
    stderr_text = "".join(_collect(stderr))
    assert "Traceback" not in stderr_text


def test_serve_watchdog_stops_when_parent_pid_is_gone(tmp_path) -> None:
    dead_parent = subprocess.Popen([sys.executable, "-c", "pass"])
    dead_parent.wait(timeout=20)

    process, stdout, stderr = _start_engine(
        tmp_path / "data", JEQ_PARENT_PID=str(dead_parent.pid)
    )
    try:
        try:
            first_line = stdout.get(timeout=20)
        except queue.Empty:
            _stop(process)
            pytest.fail(f"no ready line; stderr was:\n{''.join(_collect(stderr))}")
        assert first_line is not None and json.loads(first_line)["event"] == "ready"

        assert process.wait(timeout=15) == 0, f"engine stderr:\n{''.join(_collect(stderr))}"
    finally:
        _stop(process)

    assert _collect(stdout) == []


def test_ready_line_is_compact_single_line_json() -> None:
    line = ready_line(51234)
    assert line == (
        '{"event":"ready","port":51234,"version":"0.1.0","pid":' + str(os.getpid()) + "}"
    )
    assert "\n" not in line


def test_frozen_build_refuses_to_start_without_token(tmp_path, monkeypatch, capsys) -> None:
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    settings = Settings(_env_file=None, auth_token="", data_dir=tmp_path, port=0)

    code = serve.main(settings=settings)

    captured = capsys.readouterr()
    assert code == 2
    assert captured.out == ""
    assert "JEQ_ENGINE_TOKEN" in captured.err
    assert not (tmp_path / "workspace").exists()


def test_unfrozen_dev_may_start_without_token(tmp_path, monkeypatch) -> None:
    monkeypatch.delattr(sys, "frozen", raising=False)
    settings = Settings(_env_file=None, auth_token="", data_dir=tmp_path, port=0)
    assert startup_error(settings) is None


@pytest.mark.parametrize("host", ["0.0.0.0", "::", "192.168.1.20", "example.com"])
def test_startup_error_refuses_non_loopback_hosts(tmp_path, host) -> None:
    settings = Settings(_env_file=None, auth_token=TOKEN, host=host, data_dir=tmp_path)
    problem = startup_error(settings)
    assert problem is not None
    assert "non-loopback" in problem


@pytest.mark.parametrize("host", ["127.0.0.1", "localhost", "::1"])
def test_startup_error_allows_loopback_hosts(tmp_path, host) -> None:
    settings = Settings(_env_file=None, auth_token=TOKEN, host=host, data_dir=tmp_path)
    assert startup_error(settings) is None


def test_main_refuses_non_loopback_host(tmp_path, capsys) -> None:
    settings = Settings(_env_file=None, auth_token=TOKEN, host="0.0.0.0", data_dir=tmp_path)

    code = serve.main(settings=settings)

    captured = capsys.readouterr()
    assert code == 2
    assert captured.out == ""
    assert "non-loopback" in captured.err


def test_resolve_port_defaults_to_ephemeral(monkeypatch) -> None:
    monkeypatch.delenv("JEQ_PORT", raising=False)
    assert resolve_port(Settings(_env_file=None)) == 0
    assert resolve_port(Settings(_env_file=None, port=9123)) == 9123


def test_bind_socket_picks_ephemeral_port() -> None:
    sock = bind_socket("127.0.0.1", 0)
    try:
        address = sock.getsockname()
    finally:
        sock.close()
    assert address[0] == "127.0.0.1"
    assert address[1] > 0


def test_parent_pid_from_env(monkeypatch) -> None:
    monkeypatch.delenv("JEQ_PARENT_PID", raising=False)
    assert parent_pid_from_env() is None

    monkeypatch.setenv("JEQ_PARENT_PID", " 4321 ")
    assert parent_pid_from_env() == 4321

    monkeypatch.setenv("JEQ_PARENT_PID", "not-a-pid")
    assert parent_pid_from_env() is None

    monkeypatch.setenv("JEQ_PARENT_PID", "-5")
    assert parent_pid_from_env() is None


def test_pid_is_alive_for_current_and_exited_process() -> None:
    assert pid_is_alive(os.getpid()) is True

    child = subprocess.Popen([sys.executable, "-c", "pass"])
    child.wait(timeout=20)
    assert pid_is_alive(child.pid) is False

    assert pid_is_alive(0) is False


def test_watch_parent_calls_back_when_parent_is_missing() -> None:
    fired = threading.Event()
    thread = watch_parent(424242, fired.set, interval=0.01, is_alive=lambda pid: False)
    try:
        assert fired.wait(timeout=2)
    finally:
        thread.join(timeout=2)
    assert not thread.is_alive()


def test_watch_parent_waits_while_parent_is_alive() -> None:
    alive = {"value": True}
    fired = threading.Event()
    thread = watch_parent(424242, fired.set, interval=0.01, is_alive=lambda pid: alive["value"])
    try:
        time.sleep(0.05)
        assert not fired.is_set()
        alive["value"] = False
        assert fired.wait(timeout=2)
    finally:
        thread.join(timeout=2)
    assert not thread.is_alive()
