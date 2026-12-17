# Jeq Engine (Python backend)

Python 3.11 + FastAPI backend for Jeq. Local-first: binds loopback only, no
telemetry, no outbound network calls in M0.

**Status: M0 skeleton.** Only `GET /health` exists. The `agents/`, `memory/`,
`world/`, `tools/`, `security/` packages and `models/` adapters are interfaces
and docstrings — nothing in them runs yet. See `../docs/API.md` for the endpoint
contract and `../ARCHITECTURE.md` for the design.

## Setup

Requires [`uv`](https://docs.astral.sh/uv/) and Python 3.11 (pinned in
`.python-version`; `uv` installs it if missing).

From the `engine/` directory:

```powershell
uv sync
```

## Run

Standalone (no desktop app needed):

```powershell
uv run uvicorn app.main:app --host 127.0.0.1 --port 8765
```

Then check liveness:

```powershell
Invoke-RestMethod http://127.0.0.1:8765/health
# status service    version
# ------ -------    -------
# ok     jeq-engine 0.1.0
```

## Tests and lint

From the `engine/` directory:

```powershell
uv run pytest
uv run ruff check .
```

## Configuration

Settings come from `JEQ_*` environment variables (or a local `.env`, which is
gitignored):

| Variable | Default | Meaning |
| --- | --- | --- |
| `JEQ_HOST` | `127.0.0.1` | Bind address. Do not expose on `0.0.0.0`. |
| `JEQ_PORT` | `8765` | Default port from settings; the uvicorn CLI flag wins when running standalone. |
| `JEQ_DATA_DIR` | `%APPDATA%\jeq` | Runtime data directory. Not created in M0. |
| `JEQ_ENGINE_TOKEN` | unset | Bearer token for `/api/*` (alias: `JEQ_AUTH_TOKEN`). |
| `JEQ_CORS_ORIGINS` | localhost Tauri/Vite origins | JSON array if overridden. |

### Auth in M0

- `GET /health` is always open. It reads no config, database, or network.
- `/api` and `/api/*` require `Authorization: Bearer <token>` when a token is
  configured. Missing/wrong tokens get `401` with `WWW-Authenticate: Bearer`.
- When no token is configured, `/api` routes are not gated. Per
  `ARCHITECTURE.md`, there is no unauthenticated mode in shipped builds: the
  Tauri shell passes `JEQ_ENGINE_TOKEN` at launch, and startup token
  generation + the stdout ready handshake are M1 work.

### CORS

Locked to the desktop origins only — no wildcard:

- `tauri://localhost`
- `http://localhost:1420` (Vite dev server)
- `https://tauri.localhost`

## Layout

```text
engine/
  app/
    main.py              create_app() factory + module-level `app` for uvicorn
    api/routes.py        GET /health
    core/config.py       pydantic-settings Settings + get_settings()
    core/security.py     constant-time bearer check + auth middleware
    models/              ProviderAdapter interface, data types, provider registry
    agents/              M5 — agent definitions, step loop, model queue
    memory/              M6 — SQLite + FTS5 + sqlite-vec, embeddings
    world/               M8 — predictive state layer (not JEPA)
    tools/               M7 — file/terminal/web tools behind permission gate
    security/            M3/M7 — keyring storage, policy, audit log
  tests/test_health.py   health, auth, CORS smoke tests
```
