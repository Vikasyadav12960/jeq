# Jeq — Build Plan (v0.1.0)

Local-first, provider-independent desktop AI assistant with a Jellico-inspired
3D jelly character and a multi-agent engine. Windows 11 first, Linux later.

Goal of v0.1.0: a user installs the app, points it at their own local model
(Ollama or LM Studio) or a cloud key, gives the jelly a task, and watches a
small team of agents plan, split, work, and hand back one result.

---

## 1. Machine recon (verified 2026-12-17)

| Item | Status |
| --- | --- |
| Node / npm / pnpm | 22.23.1 / 12.0.2 / 12.26.0 — ready |
| Python | 3.11.15 + 3.14.6, `uv` 0.11.31 — use 3.11 for engine |
| Rust | 1.100.1 (msvc host) — installed |
| MSVC Build Tools + Windows SDK | Installed 2026-12-17 (Build Tools 2022 + SDK 10.0.26100) |
| WebView2 runtime | 159.x installed |
| Ollama | 0.40.23, only `hermes3:latest` (4.7 GB) pulled |
| GPU / RAM / CPU | RTX 3050 Laptop 4 GB, 15.3 GB RAM, Ryzen 7 170 (8c/16t) |
| Disk free | 166 GB |
| Git | 2.56.1 — ready |

**Implication:** everything is ready except the C++ build tools. Tauri cannot
compile until Visual Studio Build Tools (Desktop C++ workload) + Windows SDK
are installed via winget.

## 2. Recommended changes to the proposed plan

1. **Vector memory: use `sqlite-vec` + FTS5 instead of FAISS/ChromaDB.**
   One SQLite file, no native-build/packaging pain, good enough for personal
   memory. Python still does the embedding call.
2. **Python as a Tauri sidecar, proven early.** Keep the engine runnable
   standalone (`uv run`) for tests, but freeze it with PyInstaller and bundle
   it in the installer. Do a packaging smoke test at M1, not only at M10 —
   it's the biggest hidden risk in this stack.
3. **Multi-agent = one shared model + task queue on 4 GB VRAM.** No
   simultaneous local inference. Agents are roles/instructions/step loops
   over the same model, with parallel *lightweight* work only. Default
   model suggestion: `qwen2.5-coder:3b` or `llama3.2:3b` (Q4); hermes3 at
   4.7 GB will be tight on this GPU.
4. **Windows "sandbox" scope for v1 is honest:** workspace-jailed file access,
   command allowlist, confirmation prompts, audit log. Not OS-level
   isolation. A real restricted-token/AppContainer sandbox is post-1.0.
5. **World Engine naming:** implement a lightweight predictive state layer
   (task graph, expected next step / outcome, progress estimate, simple
   learned predictor from run logs). Docs must not claim Meta's JEPA.
6. **No copied Jellico assets or copy.** Original 3D character, original
   copy, original name ("inspired by" only in private notes).
7. **Code signing:** unsigned installers trigger SmartScreen. Either budget
   for an OV/EV cert or document the warning and offer a portable zip.
8. **Fallback option** if Python sidecar packaging bites: move orchestration
   to TypeScript/Rust and keep Python only for the ML lab. Recommendation is
   to stay with the Python engine and de-risk at M1.

## 3. Architecture (fixed decisions)

```
Desktop (Tauri 2 + React/TS + Tailwind + R3F)  <— localhost HTTP/SSE, token —>
Engine (Python 3.11 + FastAPI)
   core/       orchestrator, event bus, run state
   models/     provider adapters (Ollama, LM Studio, OpenAI-compatible, OpenAI, Anthropic, Gemini)
   agents/     agent definitions, step loop, shared model queue
   memory/     SQLite + FTS5 + sqlite-vec, embeddings via Ollama / provider
   world/      predictive state layer
   tools/      file, terminal, web (permission-gated)
   security/   key storage (Windows Credential Manager), policy, audit log
```

- Engine binds `127.0.0.1` on an ephemeral port; Tauri generates a per-launch
  auth token. Engine works standalone for tests and headless use.
- SQLite database in `%APPDATA%/jeq/` (WAL mode).
- Secrets in Windows Credential Manager (keyring), never in plaintext config.
- No telemetry by default; nothing leaves the machine unless the user picks a
  cloud provider for that task.
- UI areas: Home (jelly), Workspace (chat + task timeline), Agents, Models,
  Memory, Settings (permissions, resources, about).

## 4. Milestones and acceptance tests

Each milestone must pass its acceptance test and be committed before moving on.
No placeholders presented as complete.

| M | Deliverable | Acceptance test |
| --- | --- | --- |
| M0 | Repo, monorepo layout, pnpm + uv workspaces, FastAPI `/health`, Tauri window, docs skeleton, MSVC installed, git init | `pnpm dev` opens window; `uv run pytest` green; `/health` 200; first commit |
| M1 | Desktop foundation: sidecar lifecycle (dev via uv, prod via PyInstaller exe), port/token handshake, single instance, settings store, packaging smoke test | PyInstaller engine starts, is killed on window close; frozen exe + Tauri build runs on this machine |
| M2 | Interface: design tokens, shell layout, original 3D jelly (wobble, blink, pointer follow, thinking/working/speaking states), agent orbit, low-power fallback | Character reacts to mocked engine events; 60 fps on RTX 3050; no console errors |
| M3 | Model Gateway: adapter interface, Ollama (list/chat stream/embeddings), LM Studio/OpenAI-compatible, OpenAI/Anthropic/Gemini; key storage; health checks | Lists installed Ollama models; streams a reply through engine API; adapter tests with mocks |
| M4 | Chat engine: persisted threads in SQLite, streaming, cancel/regenerate, system prompt, context budget, error surfaces | Real chat with Ollama model, survives restart, cancel works mid-stream |
| M5 | Multi-agent engine: agent definitions, orchestrator (`plan â†’ delegate â†’ run â†’ review â†’ synthesize`), shared model queue, run timeline events, split animation | One sample task produces visible agent events and a single combined result; run cancellable |
| M6 | Memory: FTS5 + sqlite-vec, embeddings, explicit + summarized memories, inspect/search/delete UI, inclusion controls | Create, retrieve, delete a memory; context injection toggle verified; no cloud leak |
| M7 | Tools: workspace-scoped file tools, terminal allowlist, per-agent permission matrix, confirmation prompts, audit log | Write/execute blocked without approval and outside workspace; audit entries visible |
| M8 | World Engine: task state graph, predicted next step/outcome, progress estimate, logged predictions vs outcomes | Predictions recorded and compared for every run; docs make no JEPA overclaim |
| M9 | Security + stability: threat model, CSP, IPC auth checks, crash/restart recovery, permission audit, load/cancel soak | `sentinel` review passes; soak run without crash; checklist in docs |
| M10 | Distribution: NSIS/MSI installer, portable zip, version/changelog, GitHub Releases, signing decision, clean-profile install test | Installer runs on a clean Windows user profile and works offline with Ollama |
| M11 | Launch: Cloudflare Pages website, DNS/HTTPS, download links to GitHub Releases, docs, privacy/security pages, Turnstile if forms | Site live; download link works; verification/domain records confirmed |

## 5. Team Zero ownership

- `blueprint` — architecture contracts (engine API schema, event protocol), ADRs
- `forge` — engine (core, models, agents, tools, memory)
- `pixel` — React/Tauri UI, design system, 3D jelly
- `ledger` — repo bootstrap, Tauri/PyInstaller packaging, CI, release pipeline
- `probe` — acceptance tests per milestone, E2E with Ollama
- `sentinel` — key storage, permissions, threat model, CSP
- `quill` — README, docs, privacy/security pages, changelog
- `scout` — provider API details, Cloudflare/Pages verification, 3D technique research
- `echo` — review of milestone diffs before advancing

## 6. Order of first work (once MSVC is installed)

1. Install VS Build Tools + Windows SDK.
2. M0 bootstrap (ledger + blueprint): repo layout, engine skeleton, Tauri
   shell, API contract doc, git init, first commit.
3. M1 packaging risk burn.
4. M2 visual identity with pixel (original assets).
5. M3–M4 get real local conversations working.

## 7. Decisions (resolved 2026-12-17)

- **Approved all recommended changes:** sqlite-vec + FTS5 memory, Python
  sidecar proven at M1, shared-model agent queue, honest sandbox scope,
  original identity/assets, World Engine as lightweight predictive layer.
- **MSVC Build Tools + Windows SDK:** installed via winget (exit 0).
- **Project location:** `C:\Users\Zexx\Desktop\jeq` (moved off OneDrive
  Desktop to avoid sync/lock problems with node_modules, Cargo target, venvs).
- **Still open (decide by M10):** installer code signing (cert vs unsigned +
  portable zip), character name/branding, license.

## 8. Status

- M0: **complete** (commit `093b2f9`, 2026-12-17). Engine skeleton + tests green,
  FastAPI `/health` live-verified, Tauri 2 shell compiles (`cargo build` ->
  `jeq.exe`), React build verified, docs + API contract written, MSVC Build
  Tools + Windows SDK installed, motion/graphics skills downloaded and indexed
  in `skills.md`. Next: M1 (desktop foundation + sidecar packaging risk burn).
