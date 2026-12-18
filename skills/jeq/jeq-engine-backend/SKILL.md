---
name: jeq-engine-backend
description: Use when working on the Jeq Python engine sidecar — FastAPI app factory, loopback/token auth, stdout ready handshake, parent watchdog, settings store, graceful shutdown, PyInstaller packaging, and tests.
version: 0.1.0
---

# Jeq Engine Backend

The engine is a Python 3.11 + FastAPI sidecar in `engine/` that can also run
standalone. The contract lives in `ARCHITECTURE.md` (§2 process model, §4
storage, §6 security) and `docs/API.md`. Code and docs move together: if a
shape changes, change the doc in the same commit.

## Non-negotiables

- **Loopback only.** Bind `127.0.0.1` (or `::1`). Refuse anything else at
  startup with a stderr message and non-zero exit. Never widen CORS past the
  Tauri/Vite origins in `app/core/config.py`.
- **`/health` is the only open route.** It stays exactly
  `{"status":"ok","service":"jeq-engine","version":"0.1.0"}`, touches no DB,
  no network, no model queue, and returns in under 50 ms.
- **Every `/api/*` request needs a bearer token** (constant-time compare in
  `app/core/security.py`). No unauthenticated mode. Missing or wrong token
  gets `401` with `WWW-Authenticate: Bearer` and the `docs/API.md` error
  envelope.
- **The token is per launch.** The Tauri shell generates a 32-byte hex token
  and passes it in `JEQ_ENGINE_TOKEN` (env, never argv, never disk). The
  engine generates one with `secrets.token_hex(32)` when none is supplied in
  dev. A frozen executable (`sys.frozen`) refuses to start without
  `JEQ_ENGINE_TOKEN`.
- **Secrets never leave the OS store.** Provider keys go to Windows
  Credential Manager via `keyring` (`jeq:provider:<id>`), never into
  `config.json`, SQLite, logs, or API responses.
- **No fake endpoints.** A route that returns canned data while its milestone
  is not done is a defect (`ROADMAP.md` completion policy).

## Sidecar runtime (`app/serve.py`, `python -m app.serve`)

1. Bind an ephemeral port (`JEQ_PORT=0` default in the runner; an explicit
   `JEQ_PORT` overrides). Plain `uvicorn app.main:app --port 8765` still works
   for standalone dev.
2. Once listening, print **exactly one** JSON line to stdout and flush:
   `{"event":"ready","port":<real port>,"version":"0.1.0","pid":<pid>}`.
   Nothing else goes to stdout — send uvicorn and app logs to stderr,
   including the access log. Capture the OS-assigned port from the real
   socket, never from settings.
3. `JEQ_PARENT_PID` (optional): poll every 2 s; when the parent is gone, run
   the graceful shutdown path. Use a Windows-safe existence check and a
   POSIX fallback.
4. `POST /api/v1/engine/shutdown` (bearer): `202 {"status":"shutting_down"}`
   then stop the server asynchronously. The Tauri shell calls it on window
   close and kills the process tree after 3 s if it has not exited.
5. `JEQ_DATA_DIR` defaults to `%APPDATA%/jeq`. Settings store keeps
   non-secret config in `<data_dir>/config.json` with atomic writes
   (`os.replace`), lazy directory creation and safe fallback to defaults on a
   corrupt file. Serve it through `GET/PATCH /api/v1/settings`; reject unknown
   or secret-looking fields with `422 validation_failed`.

## Packaging

- `packaging/engine.spec` + `packaging/build-engine.ps1` freeze the engine to
  `jeq-engine.exe` with PyInstaller (already a dev dependency in
  `engine/pyproject.toml`). Include uvicorn hidden imports; keep it a console
  app so stdout handshake works (the desktop hides the window with
  `CREATE_NO_WINDOW`). Outputs land in ignored `build/` and `dist/` paths.
- Smoke test every frozen build: starts with token, prints one handshake line,
  `/health` 200, `/api/v1/settings` 401 without token and 200 with it,
  `POST /api/v1/engine/shutdown` exits 0; starts without token and exits
  non-zero with a stderr message.
- The reference machine is a 4 GB VRAM RTX 3050 laptop. No model work belongs
  in the engine startup path.

## Tests and commands

Run from `engine/`:

```powershell
uv run pytest -q
uv run ruff check .
uv run python -m app.serve      # dev sidecar, ephemeral port, with JEQ_ENGINE_TOKEN set
```

Tests must stay hermetic: pass `_env_file=None` when constructing `Settings`
so host env vars cannot leak in, use `tmp_path` for `JEQ_DATA_DIR`, and never
hang — every subprocess test has a timeout and kills the child on failure.
Keep `ruff` clean (`E, F, I, UP, B, SIM`, line length 100).
