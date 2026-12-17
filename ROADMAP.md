# Roadmap

Milestones come from [PLAN.md](PLAN.md) §4 and are not renegotiated here. This
file tracks **status** and the rules for changing it.

Status vocabulary — use exactly these words:

| Status | Means |
| --- | --- |
| `done` | acceptance test was run on the reference machine and its output is recorded in the commit or PR that closed the milestone |
| `in-progress` | actively being built; acceptance test not yet passing |
| `blocked` | cannot proceed; the blocker is written down in Notes |
| `proposed` | not started |

## Milestones

| M | Deliverable | Acceptance test (short) | Status | Notes |
| --- | --- | --- | --- | --- |
| M0 | Repo, monorepo layout (single desktop package + engine project), FastAPI `/health`, Tauri 2 shell, docs skeleton, MSVC installed, git init, motion skills catalog | `uv run pytest` green (5 passed); ruff clean; live `/health` 200; `pnpm build` + `cargo build` succeed and produce `jeq.exe`; commit `093b2f9` | **verified** | Landed 2026-12-17. MSVC Build Tools + Windows SDK 10.0.26100 installed; first Tauri binary compiled. Note: pnpm/uv workspaces dropped as unnecessary for one JS package + one Python project |
| M1 | Desktop foundation: sidecar lifecycle (uv in dev, PyInstaller exe in prod), port/token handshake, single instance, settings store, packaging smoke test | frozen engine starts and is killed on window close; frozen exe + Tauri build runs on this machine | proposed | highest hidden risk in the stack; do it before building features on top |
| M2 | Interface: design tokens, shell layout, original 3D character (wobble, blink, pointer follow, thinking/working/speaking states), agent orbit, low-power fallback | character reacts to mocked engine events; 60 fps on RTX 3050; no console errors | proposed | original assets only |
| M3 | Model Gateway: adapter interface, Ollama (list/chat stream/embeddings), LM Studio / OpenAI-compatible, OpenAI / Anthropic / Gemini, key storage, health checks | lists installed Ollama models; streams a reply through the engine API; adapter tests with mocks | proposed | API surface: `docs/API.md` M3 endpoints |
| M4 | Chat engine: persisted threads in SQLite, streaming, cancel/regenerate, system prompt, context budget, error surfaces | real chat with an Ollama model survives restart; cancel works mid-stream | proposed | |
| M5 | Multi-agent engine: agent definitions, orchestrator (`plan → delegate → run → review → synthesize`), shared model queue, run timeline events, split animation | one sample task produces visible agent events and a single combined result; run is cancellable | proposed | |
| M6 | Memory: FTS5 + sqlite-vec, embeddings, explicit + summarized memories, inspect/search/delete UI, inclusion controls | create, retrieve, delete a memory; context-injection toggle verified; no cloud leak | proposed | |
| M7 | Tools: workspace-scoped file tools, terminal allowlist, per-agent permission matrix, confirmation prompts, audit log | write/execute blocked without approval and outside the workspace; audit entries visible | proposed | |
| M8 | World Engine: task state graph, predicted next step/outcome, progress estimate, logged predictions vs outcomes | predictions recorded and compared for every run; docs make no JEPA overclaim | proposed | |
| M9 | Security + stability: threat model, CSP, IPC auth checks, crash/restart recovery, permission audit, load/cancel soak | `sentinel` review passes; soak run without crash; checklist in docs | proposed | |
| M10 | Distribution: NSIS/MSI installer, portable zip, version/changelog, GitHub Releases, signing decision, clean-profile install test | installer runs on a clean Windows profile and works offline with Ollama | proposed | unsigned builds trigger SmartScreen; decide cert vs portable-only |
| M11 | Launch: Cloudflare Pages site, DNS/HTTPS, download links to GitHub Releases, docs, privacy/security pages, Turnstile if forms | site live; download link works; verification records confirmed | proposed | |

## Completion policy

These rules exist because the failure mode here is a repo full of things that
look finished and aren't.

1. **One milestone at a time.** No work on M(n+1) beyond reading until M(n) is
   `done`. Exception: burning down a known risk early (M1 packaging) may be
   pulled forward if the current milestone is blocked.
2. **Evidence, not assertion.** A milestone moves to `done` only when the
   acceptance test was executed on the reference machine and the command plus
   output is quoted in the closing commit/PR. "It builds on my machine" is not
   evidence.
3. **Placeholders must be labeled.** A stub is allowed. A stub presented as
   working — fake data behind a real-looking UI, an endpoint returning canned
   JSON, a test asserting `True` — is a defect and blocks the milestone.
4. **Review before advancing.** `echo` reviews the milestone diff. Open findings
   block `done`.
5. **Contracts change with the code.** If an implementation needs a different
   shape than [docs/API.md](docs/API.md) or [ARCHITECTURE.md](ARCHITECTURE.md)
   describes, the doc changes in the same PR. Undocumented drift is a defect.
6. **Scope is fixed, dates are not.** If a milestone slips, add the reason to
   Notes and keep the acceptance test intact. Do not silently shrink the test to
   match what got built.
7. **Blockers are written down.** `blocked` requires a Notes entry naming the
   blocker and who can clear it.

## Current risk register

| Risk | Effect | Early signal |
| --- | --- | --- |
| PyInstaller packaging of the engine (sqlite-vec native extension, FastAPI lifespan) | M10 becomes a rewrite; sidecar may not ship at all | M1 packaging smoke test — the whole point of doing it early |
| MSVC Build Tools not installed | Resolved 2026-12-17 — installed via winget; `cargo build` links cleanly | `cargo build` fails to link |
| 4 GB VRAM with a 4.7 GB model | thrashing, unusable latency, agents serialized to a crawl | time-to-first-token over ~10 s on `hermes3:latest`; fix by pinning a 3B Q4 model |
| Unsigned installer | SmartScreen warnings kill first-run conversion | test install on a clean profile at M10 |
| Multi-agent scope creep | M5 turns into a framework project | run timeline needs more event types than `docs/API.md` defines |
