# Jeq

A local-first desktop AI assistant. You point it at a model you already have —
Ollama or LM Studio on your own machine, or a cloud key you supply — give it a
task, and watch a small team of agents plan, split the work, and hand back one
result. Everything it knows, it stores on your machine. Nothing leaves unless
you choose a cloud provider for that specific task.

Windows 11 first, Linux later.

**Status: M0 — scaffolding.** There is no working application yet. This repo
currently holds the plan, the architecture contract, and the API contract that
the engine and UI are being built against. Anything in the docs that reads like
a feature is a *specification*, not a shipped capability. Milestone status lives
in [ROADMAP.md](ROADMAP.md) and is the only place that says what actually works.

## Architecture at a glance

Two processes on one machine, talking over loopback.

```
┌──────────────────────────────────────────┐
│ Desktop app (Tauri 2 + WebView2)         │
│ React / TypeScript / Tailwind / R3F      │
│  · chat + run timeline                   │
│  · 3D character, agent orbit             │
│  · approval prompts                      │
└───────────────┬──────────────────────────┘
                │ HTTP + SSE on 127.0.0.1:<ephemeral port>
                │ Authorization: Bearer <per-launch token>
┌───────────────▼──────────────────────────┐
│ Engine (Python 3.11 + FastAPI)           │
│  core · models · agents · memory         │
│  world · tools · security                │
└───────────────┬──────────────────────────┘
                │
   ┌────────────┼─────────────┬──────────────────┐
   ▼            ▼             ▼                  ▼
SQLite        Credential    local model      cloud provider
%APPDATA%     Manager       endpoints        (only if chosen)
```

The engine is a sidecar the desktop app starts and stops. It also runs
standalone, which is how it gets tested. Details in
[ARCHITECTURE.md](ARCHITECTURE.md).

## Repo layout

```
jeq/
├─ desktop/              Tauri 2 + React frontend
│  ├─ src/               React UI, design tokens, 3D scene
│  └─ src-tauri/         Rust shell: sidecar lifecycle, window, IPC
├─ engine/               Python 3.11 FastAPI engine
│  ├─ app/
│  │  ├─ core/           orchestrator, event bus, run state, SQLite storage
│  │  ├─ models/         provider adapters (Ollama, LM Studio, OpenAI,
│  │  │                  Anthropic, Gemini, OpenAI-compatible)
│  │  ├─ agents/         agent definitions, step loop, shared-model queue
│  │  ├─ memory/         FTS5 + sqlite-vec retrieval
│  │  ├─ world/          predictive state layer
│  │  ├─ tools/          file, terminal, web — permission-gated
│  │  └─ security/       key storage, policy, audit log
│  └─ tests/
├─ docs/
│  ├─ API.md             engine HTTP API contract (v1)
│  └─ decisions/         ADRs
├─ skills/               downloaded motion/graphics agent skills (reference only)
├─ skills.md             catalog of those skills: sources, licenses, when to use
├─ PLAN.md               approved build plan and recon
├─ ARCHITECTURE.md       components, process model, contracts
├─ ROADMAP.md            milestones and what "done" means
├─ CONTRIBUTING.md       conventions, ownership, definition of done
└─ README.md
```

## Prerequisites

Development on Windows 11. Versions are what the target machine actually has.

| Tool | Version | Why |
| --- | --- | --- |
| Node.js | 22.x | frontend toolchain |
| pnpm | 10.x or newer | package manager for `desktop/` |
| Python | **3.11** (3.14 also installed; do not use it for the engine) | engine runtime |
| uv | 0.11+ | Python env + dependency management |
| Rust | 1.100+ (MSVC host) | Tauri shell |
| **Visual Studio Build Tools** + Windows SDK | latest, "Desktop development with C++" | **required** — Rust/Tauri cannot link without it |
| WebView2 runtime | current | Tauri webview |
| Ollama | optional, 0.40+ | local models; LM Studio also works |
| Git | 2.5x | |

> **Toolchain status:** MSVC Build Tools and the Windows SDK are being installed
> on the reference machine via winget (`Microsoft.VisualStudio.2022.BuildTools`,
> `Microsoft.VisualStudio.Workload.VCTools`). Until that finishes, `desktop/`
> cannot link; the frontend (`pnpm build`) and engine (`uv run pytest`) are
> unaffected.

Model note for 4 GB VRAM: prefer a 3B Q4 model (`llama3.2:3b`,
`qwen2.5-coder:3b`). `hermes3:latest` at 4.7 GB is tight and will spill.

## Quickstart

**Not runnable yet.** These are the intended entry points; they start working as
the milestones land (engine `/health` at M0, desktop window at M1). Nothing below
has been verified.

Engine, standalone (used for tests and headless work):

```bash
cd engine
uv run uvicorn app.main:app --port 8765
```

The engine prints the auth token it generated on startup; every `/api/*` call
needs `Authorization: Bearer <token>`.

Desktop, in dev (starts the engine itself):

```bash
cd desktop
pnpm dev
```

Full app, packaged:

```bash
cd desktop
pnpm tauri build
```

## Documentation

| Doc | What it answers |
| --- | --- |
| [PLAN.md](PLAN.md) | approved plan, machine recon, milestone acceptance tests |
| [ARCHITECTURE.md](ARCHITECTURE.md) | components, process model, provider contract, event protocol, security model |
| [docs/API.md](docs/API.md) | versioned HTTP + SSE contract the UI codes against |
| [ROADMAP.md](ROADMAP.md) | milestone status and completion policy |
| [CONTRIBUTING.md](CONTRIBUTING.md) | conventions, ownership, definition of done |
| [docs/decisions/](docs/decisions/) | ADRs — why the stack looks like this |

## Identity and provenance

Jeq is an original project. It takes *design inspiration* from the general idea
of a companion character that reacts to what the assistant is doing; the
character, its name, its animations, the copy, and all assets here are original
work. This project is **not affiliated with, endorsed by, or derived from
Jellico or 7frames_aryan**, and contains no code, art, text, or other assets from
it. Do not add anything to this repo that changes that.

## License

TBD. Until a license file exists, treat this as all rights reserved and do not
redistribute builds.
