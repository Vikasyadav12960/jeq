# ADR 0001 — Stack, sidecar, and the v1 security boundary

- **Status:** Accepted
- **Date:** 2026-12-17
- **Deciders:** zeroooo (owner), blueprint (architecture), ledger (packaging)
- **Supersedes:** none

> **Open items closed.** PLAN.md §7 was resolved on 2026-12-17: zeroooo approved
> all recommended changes (sqlite-vec swap, shared-model queue, sidecar proven at
> M1, honest sandbox scope, original identity) and approved installing MSVC Build
> Tools + Windows SDK. The project is **Jeq**; identifiers are `jeq-engine`,
> `jeq-desktop`, `com.jeq.app`, `%APPDATA%/jeq/`, `JEQ_ENGINE_TOKEN` (see
> ARCHITECTURE.md §1).
> **Still open, decide by M10:** installer code signing (cert vs unsigned +
> portable zip), character name/branding, license.

## Context

Jeq is a local-first desktop AI assistant for Windows 11. It has to ship as an
installable app on a machine with an RTX 3050 Laptop (4 GB VRAM, 15.3 GB RAM),
run entirely offline against a local model, and never send data anywhere unless
the user picks a cloud provider for a specific task.

The constraints that shaped everything below:

- **4 GB VRAM.** One 3B-class model at a time. Parallel local inference is not
  available; anything that assumes it will thrash.
- **Python is where the ML is.** Embeddings, tokenization, and anything that
  grows into a lab belongs in Python. Rewriting that in Rust/TS is a permanent
  tax.
- **The app must not be a browser tab.** It needs a real window, a tray, single
  instance, and OS integration.
- **Honesty about sandboxing.** Windows has real isolation primitives
  (AppContainer, restricted tokens, job objects) but wiring them for arbitrary
  tool execution is a project of its own, and getting it half-right is worse than
  saying plainly what the boundary is.
- **Packaging is the biggest hidden risk.** A Python sidecar with a native SQLite
  extension is exactly the kind of thing that works in dev and fails in an
  installer.

## Decision

### 1. Desktop: Tauri 2 + React + TypeScript

Tauri 2 shell with a React/TypeScript frontend (Tailwind for styling, React Three
Fiber for the character scene), built with Vite and pnpm.

### 2. Engine: Python 3.11 + FastAPI, as a Tauri sidecar

The engine is a separate process, a FastAPI app on `127.0.0.1` with an ephemeral
port and a per-launch bearer token. It runs standalone via `uv run` for tests and
headless use. It ships frozen with **PyInstaller**, and that packaging path is
proven at **M1**, not at release time.

### 3. Memory: SQLite + FTS5 + `sqlite-vec`

One SQLite file in `%APPDATA%/jeq/`, WAL mode, holding threads,
messages, runs, agents, memories, and the audit log. Keyword search via FTS5,
vector search via `sqlite-vec` in the same file. Embeddings are computed by the
Python side through Ollama or a configured provider.

### 4. Multi-agent: one shared model, serialized by a task queue

Agents are roles (prompt + tool allowlist + step budget), not processes. All
generation goes through one model queue with a local concurrency of 1, shared
with the embedding path. Real parallelism is limited to cheap non-model work.

### 5. Windows "sandbox" for v1 = workspace jail + allowlist + confirmation + audit

Not OS-level isolation. File tools are jailed to a workspace root, the terminal
tool runs an allowlist of commands with fixed argument shapes, irreversible or
outward-facing actions require explicit user approval, and every machine-touching
action is audited. AppContainer / restricted-token isolation is post-1.0.

### 6. Original identity

Original character, original name, original copy. Jellico is a private design
reference only. No assets, code, or text from it. Not affiliated with Jellico or
7frames_aryan.

### 7. Naming: the product is Jeq, "World Engine" is a component

The product is **Jeq**. Its predictive layer is the
**World Engine**: task state graph, predicted next step, progress estimate,
outcome prediction, and prediction-vs-outcome logging. It is not Meta's JEPA and
no document may imply it is. Details and non-claims:
[ARCHITECTURE.md §8](../../ARCHITECTURE.md).

## Consequences

### Positive

- **Python stays where the ML is.** Provider adapters, embeddings, and retrieval
  are written once, in the ecosystem that has the libraries.
- **The UI is a web app.** React/R3F gives the 3D character without a game engine,
  and the same components could serve a future web preview.
- **One file of state.** Backup is a file copy. Memory search is one query, not a
  join across two stores. No vector DB to keep in sync or corrupt separately.
- **The engine is testable without the app.** `uv run pytest` and curl against a
  standalone engine means the acceptance tests do not need a GUI.
- **The security story is defensible.** Every claim in the docs maps to code that
  exists, which is worth more than an isolation claim we cannot test.
- **Serialized inference is honest about the hardware.** Users see a real
  timeline at a predictable speed instead of a card that thrashes.

### Negative / accepted costs

- **Two runtimes to package.** PyInstaller + Tauri means two build systems, two
  failure modes, and a bigger installer. Mitigated by burning the packaging risk
  at M1.
- **Sidecar lifecycle bugs are annoying.** Orphaned engines, port races, zombie
  processes on crash. Mitigated with a parent-PID watchdog and a graceful
  shutdown path, but it will produce bug reports.
- **Multi-agent is slow on this GPU.** Five agents × five steps = 25 serial
  generations. The feature is real; the speed is a hardware limit.
- **The security boundary is weaker than the word "sandbox" suggests.** We
  compensate by naming it precisely everywhere. A tool still runs with the user's
  privileges.
- **SQLite is a single point of failure.** WAL plus periodic backups; corruption
  takes threads, memories, and audit together.
- **`sqlite-vec` is a young project.** Its API may move. Pinned, and the memory
  layer isolates it behind a thin interface so a swap is contained.

## Alternatives considered

| Alternative | Why rejected | Honest cost of the choice we made |
| --- | --- | --- |
| **Electron + Node engine** | 150 MB+ baseline, heavy RAM on a 15 GB laptop, no path to OS integration without extra native work. A single-language stack is genuinely simpler. | We pay a two-runtime packaging problem and an IPC boundary that Electron would not have. |
| **Orchestration in TypeScript/Rust, Python only for the ML lab** | Two processes either way, plus a rewrite of every adapter, the agent loop, and retrieval in a second language. Kept as the documented fallback (PLAN §2.8) if PyInstaller fails at M1. | If packaging does fail, this fallback is a real migration, not a config flag. |
| **ChromaDB or FAISS for vectors** | Separate store to run, persist, and corrupt; FAISS has no metadata story; Chroma adds a server-shaped dependency to a desktop app; both complicate PyInstaller. | `sqlite-vec` is less mature and has fewer indexing options. Acceptable at personal-memory scale (tens of thousands of rows). |
| **One model per agent** | 4 GB VRAM makes it impossible locally. Would mean either cloud-only agents or constant model swapping. | Agent variety comes from prompts and tools, not weights — less diverse reasoning than separate models. |
| **Cloud-first orchestration** | Contradicts local-first; makes the offline promise false. | Local models are weaker at tool use and long planning; the agent loop has to be more defensive. |
| **AppContainer / restricted-token sandbox in v1** | Weeks of Windows-specific work, hard to test, and half-implemented isolation invites overclaiming. | v1 tools run with user privileges. Prompt injection into a tool call is mitigated by approvals, not prevented by the OS. |
| **Docker/WSL isolation for tools** | Requires the user to install and run a VM stack; kills the "just install it" promise and offline-first simplicity. | No OS isolation at all in v1. |
| **Web app instead of desktop** | Cannot read local files, cannot talk to Ollama without CORS/proxy games, cannot manage a sidecar process. | We own a desktop install path, code signing, and SmartScreen problems. |

## Revisit triggers

Reopen this ADR if any of these happen:

1. **PyInstaller cannot bundle `sqlite-vec` or the FastAPI lifespan cleanly at
   M1.** Then the sidecar decision is wrong and the TypeScript/Rust fallback
   (PLAN §2.8) becomes the plan.
2. **Retrieval quality is unusable at real memory counts** (roughly >50k rows, or
   latency >200 ms on the reference machine). Then a dedicated vector index earns
   its complexity.
3. **The user base has GPUs that can hold two models** and users ask for
   genuinely concurrent agents. Then the model queue needs a concurrency model,
   not just a bigger number.
4. **A real Windows isolation primitive becomes cheap to adopt** (a maintained
   AppContainer library, or Tauri exposes one). Then the v1 boundary in §5 can be
   replaced rather than patched.
5. **Code signing is decided** (cert vs portable-only). That is a distribution
   decision, tracked at M10, not an architecture change.
