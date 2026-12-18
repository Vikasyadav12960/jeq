# Jeq Engine (Python backend)

Python 3.11 + FastAPI backend for Jeq. Local-first: binds loopback only, no
telemetry, no outbound network calls yet.

**Status: engine side of M1 is in place.** The process model (ephemeral port
picked by the OS, stdout ready handshake, bearer token, parent watchdog, graceful
shutdown) and the settings store are implemented. Endpoints that exist today:

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/health` | liveness; no auth, no DB, no network |
| `GET` | `/api/v1/settings` | non-secret app settings |
| `PATCH` | `/api/v1/settings` | partial update; 422 on invalid/secret fields |
| `POST` | `/api/v1/engine/shutdown` | `202 {"status":"shutting_down"}`, then exit |

Everything else in `docs/API.md` (models, threads, runs, agents, memories,
audit) is still a specification, not code. Freezing the engine into
`jeq-engine.exe` and wiring it to the Tauri shell live under `desktop/`; see
[`../ARCHITECTURE.md`](../ARCHITECTURE.md) §2 and [`../docs/API.md`](../docs/API.md)
for the contract.

## Setup

Requires [`uv`](https://docs.astral.sh/uv/) and Python 3.11 (pinned in
`.python-version`; `uv` installs it if missing).

```powershell
uv sync
```

## Run

### As a sidecar (what the desktop shell launches)

```powershell
$env:JEQ_ENGINE_TOKEN = "<per-launch token>"
uv run python -m app.serve        # also: uv run python -m app
```

`python -m app.serve` is the entrypoint PyInstaller freezes (`app.serve:main`).

- **Loopback only.** Binds `127.0.0.1` (or `::1`); `localhost` maps to
  `127.0.0.1`. Any other `JEQ_HOST` is refused with a message on stderr and exit
  code `2` before any socket is opened.
- **Ephemeral port by default.** The port is `0` unless `JEQ_PORT` (or `port` in
  settings) is set explicitly, so the OS picks a free port and two engines never
  collide.
- **Ready handshake.** Once the socket is listening, exactly one compact JSON
  line is printed to **stdout** and flushed:

  ```json
  {"event":"ready","port":51234,"version":"0.1.0","pid":12345}
  ```

  `port` is the OS-assigned port read from the bound socket; `pid` is the
  engine process. Nothing else is ever written to stdout — uvicorn logs, access
  logs, warnings, and startup errors all go to **stderr** (access logging is
  off). A client should parse the first stdout line, then health-poll
  `http://127.0.0.1:<port>/health`.
- **Startup failure.** Bind errors and other startup failures print a reason to
  stderr and exit non-zero (usually `1`; refused configuration exits `2`).

### Standalone (no desktop app)

```powershell
$env:JEQ_ENGINE_TOKEN = "dev-token"
uv run uvicorn app.main:app --host 127.0.0.1 --port 8765
```

`--port` on the uvicorn CLI wins for standalone runs. `/health` is open;
`/api/*` requires `Authorization: Bearer $env:JEQ_ENGINE_TOKEN`, so set the env
var (the token is never printed by a standalone run).

Then check liveness:

```powershell
Invoke-RestMethod http://127.0.0.1:8765/health
# status service    version
# ------ -------    -------
# ok     jeq-engine 0.1.0

$auth = @{ Authorization = "Bearer $env:JEQ_ENGINE_TOKEN" }
Invoke-RestMethod http://127.0.0.1:8765/api/v1/settings -Headers $auth
```

## Authentication

There is **no unauthenticated mode**; every `/api/*` request requires
`Authorization: Bearer <token>`, and `/health` is the only open route.

- The token comes from `JEQ_ENGINE_TOKEN` (alias `JEQ_AUTH_TOKEN`). The desktop
  shell generates a 32-byte random token per launch and passes it in the child's
  environment — never in argv, never on disk.
- When the variable is unset, `create_app()` generates one with
  `secrets.token_hex(32)`. The active token is exposed in-process as
  `app.state.engine_token` (and mirrored to `settings.auth_token`).
- A **frozen** build (`sys.frozen`) refuses to start without
  `JEQ_ENGINE_TOKEN`: it prints an error to stderr and exits `2` before binding.
  Only unfrozen dev runs auto-generate a token, and that generated token is not
  printed, so standalone dev must set the env var.
- Missing, malformed, or wrong tokens get `401` with `WWW-Authenticate: Bearer`
  and the standard error envelope:

  ```json
  {
    "error": {
      "code": "unauthorized",
      "message": "Missing or invalid bearer token.",
      "details": {}
    }
  }
  ```

  Token comparison is constant-time (`secrets.compare_digest`).

## Shutdown and parent watchdog

- `POST /api/v1/engine/shutdown` (bearer-protected) returns
  `202 {"status": "shutting_down"}` and then asks the server loop to exit
  gracefully. Under `python -m app.serve` the process exits `0` within ~2
  seconds. Tests and embedders can inject `app.state.shutdown_callback`; when it
  is unset the route still returns `202`.
- If `JEQ_PARENT_PID` is set to a positive integer, the runner polls it every
  2 s (Windows `OpenProcess`/`GetExitCodeProcess`, POSIX `os.kill(pid, 0)`) and
  takes the same graceful shutdown path when the parent disappears, so closing
  the desktop app cannot leave an orphaned engine. Unset → no watchdog. The
  watch starts after the ready line is printed.

## Configuration

Settings come from `JEQ_*` environment variables (or a local `.env`, which is
gitignored):

| Variable | Default | Meaning |
| --- | --- | --- |
| `JEQ_HOST` | `127.0.0.1` | Bind address. Only `127.0.0.1`, `localhost`, `::1` are accepted. |
| `JEQ_PORT` | unset → ephemeral | Port for `python -m app.serve`. Unset/`0` lets the OS choose; reported in the handshake. |
| `JEQ_DATA_DIR` | `%APPDATA%\jeq` | Runtime data directory (engine state and `config.json`). |
| `JEQ_ENGINE_TOKEN` | unset → generated (dev only) | Bearer token for `/api/*` (alias `JEQ_AUTH_TOKEN`). Required when frozen. |
| `JEQ_PARENT_PID` | unset | Parent process to watch; the engine exits gracefully when it disappears. |
| `JEQ_CORS_ORIGINS` | localhost Tauri/Vite origins | JSON array if overridden. |

### App settings — `config.json`

Non-secret app settings live in `<data_dir>/config.json` (`%APPDATA%\jeq\config.json`
on Windows), managed by `app/core/settings_store.py`.

```json
{
  "default_provider": "ollama",
  "default_model": null,
  "workspace_root": "C:\\Users\\you\\AppData\\Roaming\\jeq\\workspace",
  "theme": "system",
  "onboarding_complete": false
}
```

- `GET /api/v1/settings` returns this object, filling defaults when the file is
  missing. `workspace_root` defaults to `<data_dir>/workspace`.
- `PATCH /api/v1/settings` takes any subset of those fields and returns the full
  updated object. Unknown fields, wrong types, and secret-looking keys
  (`api_key`, `token`, `secret`, `password`, `credential`, `bearer`,
  `authorization` — matched as substrings, case-insensitive) are rejected with
  `422`:

  ```json
  {
    "error": {
      "code": "validation_failed",
      "message": "Field 'api_key' looks like a secret; secrets are never stored in config.json.",
      "details": {
        "errors": [{ "loc": "api_key", "type": "secret_field", "msg": "secret" }]
      }
    }
  }
  ```

  `default_model: null` clears the model. Secrets are never written here; API
  keys belong in Windows Credential Manager (`jeq:provider:<id>`).
- Writes are atomic: the JSON is written to a temp file in the same directory,
  fsynced, then `os.replace`d over `config.json`. The data directory is created
  lazily on the first write; reads of a missing file return defaults.
- A corrupt or schema-invalid `config.json` is logged to stderr and ignored —
  the engine falls back to defaults rather than failing startup. The next
  `PATCH` overwrites it.

### CORS

Locked to the desktop origins only — no wildcard:

- `tauri://localhost`
- `http://localhost:1420` (Vite dev server)
- `https://tauri.localhost`

## Tests and lint

From the `engine/` directory:

```powershell
uv run pytest
uv run ruff check .
```

Tests use `tmp_path` for `JEQ_DATA_DIR`/`data_dir`, so they never touch
`%APPDATA%\jeq`. `tests/test_serve.py` starts a real `python -m app.serve`
subprocess on an ephemeral port to verify the handshake, stdout purity, auth,
persistence, and graceful shutdown; it reads the ready line with a timeout so a
failure cannot hang the suite.

## Layout

```text
engine/
  app/
    __main__.py          python -m app → app.serve:main
    serve.py             sidecar runner: loopback bind, handshake, watchdog, shutdown
    main.py              create_app() factory + module-level `app` for standalone uvicorn
    api/routes.py        GET /health, GET/PATCH /api/v1/settings, POST /api/v1/engine/shutdown
    api/errors.py        exception handlers rendering the error envelope
    core/errors.py       shared {"error": {"code", "message", "details"}} builder
    core/config.py       pydantic-settings Settings + get_settings()
    core/security.py     constant-time bearer check + always-on auth middleware
    core/settings_store.py  AppSettings model + atomic <data_dir>/config.json store
    models/              ProviderAdapter interface, data types, provider registry
    agents/              M5 — agent definitions, step loop, model queue
    memory/              M6 — SQLite + FTS5 + sqlite-vec, embeddings
    world/               M8 — predictive state layer (not JEPA)
    tools/               M7 — file/terminal/web tools behind permission gate
    security/            M3/M7 — keyring storage, policy, audit log
  tests/
    test_health.py           health, always-on auth, generated token, CORS
    test_settings_store.py   defaults, atomic writes, validation, secrets, corruption
    test_settings_api.py     GET/PATCH /api/v1/settings over HTTP
    test_engine_shutdown.py  shutdown route: auth, 202 body, callback dispatch
    test_serve.py            subprocess handshake + real port, frozen refusal, watchdog
```
