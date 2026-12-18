"""Console entrypoint for the Jeq engine sidecar.

Run it in dev with ``python -m app.serve`` (or ``python -m app``); PyInstaller
uses :func:`main` as the frozen entrypoint.

Behaviour fixed by ARCHITECTURE.md §2 and docs/API.md §0:

- binds ``127.0.0.1`` only, on an ephemeral port by default;
- prints exactly one JSON handshake line to **stdout** once the socket is
  listening — everything else (uvicorn logs included) goes to stderr;
- requires a bearer token on every ``/api/*`` route; a frozen build refuses to
  start without ``JEQ_ENGINE_TOKEN``;
- shuts down gracefully on ``POST /api/v1/engine/shutdown``, SIGINT/SIGTERM, or
  when ``JEQ_PARENT_PID`` disappears.
"""

from __future__ import annotations

import ctypes
import json
import logging
import os
import socket
import sys
import threading
import time
from collections.abc import Callable
from typing import Any

import uvicorn

from app import __version__
from app.core.config import Settings, get_settings
from app.main import create_app

LOOPBACK_HOSTS: frozenset[str] = frozenset({"127.0.0.1", "localhost", "::1"})
WATCHDOG_INTERVAL_S = 2.0
GRACEFUL_SHUTDOWN_TIMEOUT_S = 2
EXIT_FAILURE = 1
EXIT_USAGE = 2

# Windows GetExitCodeProcess returns this while the process is still running.
_STILL_ACTIVE = 259
_ERROR_ACCESS_DENIED = 5

logger = logging.getLogger("app.serve")


def ready_line(port: int) -> str:
    """The one line the desktop shell parses to learn the port (compact JSON, no newline)."""
    return json.dumps(
        {"event": "ready", "port": port, "version": __version__, "pid": os.getpid()},
        separators=(",", ":"),
    )


def resolve_port(settings: Settings) -> int:
    """Return the port to bind: 0 (ephemeral) unless ``JEQ_PORT`` was set explicitly."""
    return settings.port if "port" in settings.model_fields_set else 0


def normalize_host(host: str) -> str:
    """Map ``localhost`` to the loopback address we actually bind."""
    host = host.strip()
    return "127.0.0.1" if host == "localhost" else host


def startup_error(settings: Settings) -> str | None:
    """Return a human-readable reason to refuse startup, or None when it is safe."""
    if settings.host.strip() not in LOOPBACK_HOSTS:
        return (
            f"refusing to bind non-loopback host {settings.host!r}; "
            "bind 127.0.0.1, localhost, or ::1 only."
        )
    if not settings.auth_token and getattr(sys, "frozen", False):
        return "JEQ_ENGINE_TOKEN is required in a frozen build; refusing to start without a token."
    return None


def bind_socket(host: str, port: int) -> socket.socket:
    """Bind and return a listening socket. Raises ``OSError`` if the port is taken."""
    family = socket.AF_INET6 if ":" in host else socket.AF_INET
    sock = socket.socket(family, socket.SOCK_STREAM)
    try:
        if sys.platform == "win32":
            # Exclusive use so a second engine cannot silently share the port.
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        else:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind((host, port))
    except OSError:
        sock.close()
        raise
    return sock


def parent_pid_from_env() -> int | None:
    """Read ``JEQ_PARENT_PID``; ignore unset, non-numeric, or non-positive values."""
    raw = os.environ.get("JEQ_PARENT_PID", "").strip()
    if not raw:
        return None
    try:
        pid = int(raw)
    except ValueError:
        logger.warning("Ignoring invalid JEQ_PARENT_PID=%r", raw)
        return None
    return pid if pid > 0 else None


def pid_is_alive(pid: int) -> bool:
    """Best-effort liveness check for another process.

    Windows uses ``OpenProcess``/``GetExitCodeProcess``; elsewhere ``os.kill(pid,
    0)``. A reused PID reads as alive — good enough for a parent watchdog.
    """
    if pid <= 0:
        return False
    if sys.platform == "win32":
        return _win32_pid_is_alive(pid)
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def _win32_pid_is_alive(pid: int) -> bool:
    from ctypes import wintypes

    process_query_limited_information = 0x1000
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
    kernel32.OpenProcess.restype = wintypes.HANDLE
    kernel32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
    kernel32.GetExitCodeProcess.restype = wintypes.BOOL
    kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
    kernel32.CloseHandle.restype = wintypes.BOOL

    handle = kernel32.OpenProcess(process_query_limited_information, False, pid)
    if not handle:
        # Access denied means the process exists but is not ours to inspect.
        return ctypes.get_last_error() == _ERROR_ACCESS_DENIED
    try:
        exit_code = wintypes.DWORD()
        if not kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
            return False
        return exit_code.value == _STILL_ACTIVE
    finally:
        kernel32.CloseHandle(handle)


def watch_parent(
    parent_pid: int,
    on_gone: Callable[[], None],
    *,
    interval: float = WATCHDOG_INTERVAL_S,
    is_alive: Callable[[int], bool] = pid_is_alive,
) -> threading.Thread:
    """Poll ``parent_pid`` every ``interval`` seconds; call ``on_gone`` once it disappears.

    Returns the daemon thread, mostly so tests can join it.
    """

    def _watch() -> None:
        while True:
            time.sleep(interval)
            if not is_alive(parent_pid):
                logger.warning("Parent process %d is gone; shutting down.", parent_pid)
                on_gone()
                return

    thread = threading.Thread(target=_watch, name="jeq-parent-watchdog", daemon=True)
    thread.start()
    return thread


class EngineServer(uvicorn.Server):
    """``uvicorn.Server`` that reports readiness and exposes a thread-safe shutdown hook."""

    def __init__(self, config: uvicorn.Config, on_started: Callable[[], None]) -> None:
        super().__init__(config)
        self._on_started = on_started

    async def startup(self, sockets: list[socket.socket] | None = None) -> None:
        await super().startup(sockets=sockets)
        if self.started:
            self._on_started()

    def request_shutdown(self) -> None:
        """Ask the server loop to exit gracefully. Safe to call from any thread."""
        self.should_exit = True


def _configure_logging() -> None:
    """Send Python/uvicorn logs to stderr so stdout carries only the handshake."""
    logging.basicConfig(
        stream=sys.stderr,
        level=logging.INFO,
        format="%(levelname)s:     %(message)s",
    )


def main(settings: Settings | None = None) -> int:
    """Run the engine until it is asked to stop. Returns the process exit code."""
    _configure_logging()
    settings = settings or get_settings()

    problem = startup_error(settings)
    if problem:
        print(f"jeq-engine: {problem}", file=sys.stderr, flush=True)
        return EXIT_USAGE

    bind_host = normalize_host(settings.host)
    port = resolve_port(settings)

    app = create_app(settings)
    try:
        sock = bind_socket(bind_host, port)
    except OSError as exc:
        print(f"jeq-engine: failed to bind {bind_host}:{port}: {exc}", file=sys.stderr, flush=True)
        return EXIT_FAILURE
    bound_port: int = sock.getsockname()[1]

    config = uvicorn.Config(
        app,
        host=bind_host,
        port=bound_port,
        access_log=False,
        log_config=None,
        timeout_graceful_shutdown=GRACEFUL_SHUTDOWN_TIMEOUT_S,
    )

    parent_pid = parent_pid_from_env()
    server: EngineServer

    def _on_started() -> None:
        print(ready_line(bound_port), flush=True)
        # Start watching only after the handshake: a dead parent during startup
        # would otherwise race the ready line.
        if parent_pid is not None:
            watch_parent(parent_pid, server.request_shutdown)

    server = EngineServer(config, on_started=_on_started)
    app.state.shutdown_callback = server.request_shutdown

    try:
        server.run(sockets=[sock])
    except SystemExit as exc:
        # uvicorn exits via SystemExit(STARTUP_FAILURE) when startup is refused.
        code: Any = exc.code
        exit_code = code if isinstance(code, int) else EXIT_FAILURE
        print(
            f"jeq-engine: server exited during startup (code {exit_code}).",
            file=sys.stderr,
            flush=True,
        )
        return exit_code or EXIT_FAILURE

    if not server.started:
        print("jeq-engine: server did not start.", file=sys.stderr, flush=True)
        return EXIT_FAILURE
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
