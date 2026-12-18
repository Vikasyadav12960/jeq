# Architecture

This is the contract. [PLAN.md](PLAN.md) is the approved plan; where PLAN leaves
a detail open, this file fills it in and says so. If code and this document
disagree, one of them is a bug — open it rather than working around it.

Scope of this document: component boundaries, the process model, the provider
adapter contract, storage layout, the event protocol, the security model, and
what the "World Engine" name does and does not mean.

## 1. Components

| Component | Lives in | Owns | Lands at |
| --- | --- | --- | --- |
| Desktop interface | `desktop/src/`, `desktop/src-tauri/` | window, React UI, 3D character, chat view, run timeline, approval prompts, design tokens | M1–M2 |
| AI core | `engine/app/core/` | orchestrator, event bus, run state machine, persistence (SQLite schema + migrations) | M4–M5 |
| Model gateway | `engine/app/models/` | provider adapters, streaming, health checks, model listing, request normalization | M3 |
| Agent engine | `engine/app/agents/` | agent definitions, step loop, shared-model queue, delegation policy | M5 |
| Memory engine | `engine/app/memory/` | FTS5 index, sqlite-vec index, embeddings, retrieval scoring, inclusion rules | M6 |
| World engine | `engine/app/world/` | task state graph, next-step and outcome prediction, progress estimate, prediction logging | M8 |
| Tool engine | `engine/app/tools/` | file, terminal, web tools; argument validation; permission gate | M7 |
| Storage engine | `engine/app/core/storage.py` + `engine/app/core/migrations/` | one SQLite file, WAL, migrations, transactions, backup | M4 |
| Security | `engine/app/security/` | key storage (Credential Manager), policy evaluation, audit log, token check | M3 / M7 |

Storage sits inside `core/` rather than getting its own top-level area because
PLAN fixes the package list. If it outgrows `core/`, it graduates to
`engine/app/storage/` in a dedicated PR that updates this table.

The dependency direction is one-way and enforced by review:

```
desktop ──HTTP/SSE──► core ──► agents ──► models
                        │         └────► tools ──► security
                        ├────► memory
                        └────► world
```

`models/` must not import `agents/` or `tools/`. `world/` may read run logs but
must never be required for a run to complete — it always has a heuristic
fallback. That keeps a predictor bug from taking the assistant down.

### Canonical names

Fixed by zeroooo on 2026-12-17 (PLAN.md §7). Use these exact strings — a stray
Any leftover old product-name reference anywhere in the tree is a rename bug,
not a style choice.

| Thing | Value |
| --- | --- |
| Product name, user-facing | **Jeq** |
| Repository | `jeq` |
| Engine distribution / frozen exe | `jeq-engine` / `jeq-engine.exe` |
| Desktop package | `jeq-desktop` |
| Tauri bundle identifier | `com.jeq.app` |
| Data directory | `%APPDATA%/jeq/` |
| Auth token env var | `JEQ_ENGINE_TOKEN` |
| Credential Manager target | `jeq:provider:<id>` |
| Predictive layer (a component, not the product) | World Engine, `engine/app/world/` |

## 2. Process model

Two OS processes, one machine, loopback only.

```
┌────────────────────────────────────────────┐
│ Tauri app process                          │
│  Rust shell  ──spawns──►  engine child     │
│      │                     (uvicorn / exe) │
│      └── WebView2 ── fetch + EventSource ──┼──► 127.0.0.1:<ephemeral>
└────────────────────────────────────────────┘
```

**Startup sequence**

1. Rust resolves the engine: in dev `uv run python -m app.serve` (cwd `engine/`),
   in a packaged build the frozen `jeq-engine.exe` next to the desktop exe. Both
   bind port 0 (the OS picks) unless `JEQ_PORT` is set explicitly; the port is
   read back from the bound socket, never from settings.
2. Rust generates a 32-byte random token, hex-encoded, and passes it as
   `JEQ_ENGINE_TOKEN` in the child's environment, along with `JEQ_PARENT_PID`.
   The token is never written to disk and never appears in argv (argv is
   world-readable in the process list).
3. The engine binds `127.0.0.1` (exclusive bind on Windows) on an ephemeral
   port, then prints exactly one handshake line to stdout:
   `{"event":"ready","port":51234,"version":"0.1.0","pid":12345}`. All logs,
   including uvicorn startup and access logs, go to stderr.
4. Rust parses that line, health-polls `GET /health` until 200 (2 s budget,
   10 s deadline), then shows the window. If the handshake never arrives, the
   window shows a startup-failure screen with the captured stderr — not a blank
   white window.
5. On window close, Rust sends `POST /api/v1/engine/shutdown`, waits 3 s, then
   kills the process tree. No orphaned engines: the engine also exits when its
   parent PID disappears (watchdog, 2 s poll) or on SIGINT/SIGTERM.

**Auth rule.** Every `/api/*` request carries `Authorization: Bearer <token>`;
`/health` is the only open route. There is no unauthenticated mode. If
`JEQ_ENGINE_TOKEN` is set (the desktop shell always sets it), that token is
enforced. When it is unset (standalone dev/tests), the engine generates
`secrets.token_hex(32)` itself and exposes it as `app.state.engine_token`; a
frozen executable refuses to start without `JEQ_ENGINE_TOKEN`. A non-loopback
`JEQ_HOST` is refused at startup before binding. A bad or missing token gets
`401` with `WWW-Authenticate: Bearer` and the `docs/API.md` error envelope.

**Single instance.** Tauri single-instance plugin; a second launch focuses the
existing window. Two engines pointing at one SQLite file is not supported.

**Standalone.** `uv run uvicorn app.main:app --port 8765` (or
`uv run python -m app.serve` for the handshake + ephemeral port) gives a fully
usable engine with no desktop app. Set `JEQ_ENGINE_TOKEN` when calling `/api/*`
routes — there is no unauthenticated mode. Tests and headless use depend on
this, so no engine feature may require the Tauri shell to function.

**Timeouts.** Client HTTP timeout 30 s for normal calls; SSE streams have no
overall timeout but a 90 s idle timeout, and the UI reconnects with
`Last-Event-ID`.

## 3. Provider adapter contract

Every provider is the same shape behind one interface. The gateway, not the
adapter, decides retries, queueing, and how failures surface.

```python
# engine/app/models/base.py

class ProviderAdapter(Protocol):
    id: str                     # "ollama" | "lmstudio" | "openai" | "openai_compatible"
                                # | "anthropic" | "gemini"
    capabilities: ProviderCapabilities

    async def health(self) -> HealthResult: ...
    async def list_models(self) -> list[ModelInfo]: ...
    async def chat_stream(self, req: ChatRequest) -> AsyncIterator[ChatChunk]: ...
    async def embed(self, req: EmbedRequest) -> EmbedResult: ...  # only if capability set
```

```python
@dataclass(frozen=True)
class ProviderCapabilities:
    chat: bool
    embeddings: bool
    tools: bool          # native function calling
    vision: bool
    streaming: bool
    context_window: int | None

@dataclass(frozen=True)
class ChatRequest:
    model: str
    messages: list[Message]          # role: system | user | assistant | tool
    temperature: float = 0.7
    max_tokens: int | None = None
    stop: list[str] = ()
    tools: list[ToolSpec] | None = None
    timeout_s: float = 60.0
    request_id: str = ""

@dataclass(frozen=True)
class ChatChunk:
    delta_text: str = ""
    tool_call_delta: dict | None = None
    finish_reason: str | None = None   # "stop" | "length" | "tool_calls" | None
    usage: Usage | None = None         # tokens_in / tokens_out, None if unknown
    provider_request_id: str | None = None

@dataclass(frozen=True)
class ModelInfo:
    id: str
    label: str
    context_window: int | None
    size_bytes: int | None
    quantization: str | None
    supports: frozenset[str]           # subset of {"chat","embeddings","tools","vision"}

@dataclass(frozen=True)
class ProviderError(Exception):
    code: str            # "auth_failed" | "model_missing" | "rate_limited"
                         # | "timeout" | "unreachable" | "bad_response" | "cancelled"
    message: str
    retryable: bool
    status: int | None = None
```

Rules that adapters must follow:

- **Normalize, don't leak.** Provider-specific JSON never reaches the API layer.
  Differences that matter (tool-call format, role names, system-prompt handling)
  are absorbed inside the adapter.
- **Errors are exceptions.** Transport, auth, and HTTP errors raise
  `ProviderError`. A failure after tokens were already emitted also raises; the
  gateway closes the stream with `stream.error` so the UI can keep the partial
  text and label it incomplete.
- **Retry only before the first token.** The gateway retries `retryable` errors
  up to 2 times with jittered backoff (250 ms, 1 s) and only while zero deltas
  have been emitted. Retrying mid-stream duplicates text, which is worse than
  failing.
- **Cancellation closes the socket.** When the caller cancels the task, the
  adapter must cancel the underlying HTTP request and return promptly. A
  cancelled run must not keep a model generating.
- **Usage is best-effort.** Local runtimes often report no token counts. Emit
  `None`; never estimate silently. The UI shows counts only when present.
- **Embeddings are optional.** If a provider cannot embed, the memory engine
  falls back to Ollama's embed endpoint, then to FTS5-only retrieval. Retrieval
  degrades; it does not fail.

Adapter conformance is tested against recorded fixtures, not a live model. One
live smoke test per provider is tagged `@pytest.mark.live` and excluded from the
default suite.

## 4. Storage

Everything local, one directory, no roaming.

| Path | Contents |
| --- | --- |
| `%APPDATA%/jeq/engine.db` | SQLite, WAL mode: threads, messages, runs, run_events, agents, memories, memory_fts, memory_vec, audit, providers |
| `%APPDATA%/jeq/engine.db-wal`, `-shm` | WAL sidecars; never copy the db without checkpointing |
| `%APPDATA%/jeq/config.json` | non-secret settings only (default provider, model, UI prefs, workspace root) |
| `%APPDATA%/jeq/logs/engine-YYYY-MM-DD.log` | rotating, 7 days, no prompt content by default |
| `%APPDATA%/jeq/workspace/` | default root that file tools are jailed to |
| Windows Credential Manager | API keys, target name `jeq:provider:<id>`, via `keyring` |

`config.json` is owned by `engine/app/core/settings_store.py` (M1) and served
through `GET/PATCH /api/v1/settings`: writes are atomic (temp file in the same
directory, then `os.replace`), a missing or corrupt file reads as defaults with
a stderr warning, and unknown or secret-looking fields are rejected with `422`.

Why one SQLite file: sqlite-vec and FTS5 both live inside it, so a memory search
is one query instead of a join across stores, and backup is a file copy. There is
no separate vector database to keep in sync and nothing to corrupt independently.

Secrets never touch `engine.db`, `config.json`, logs, or crash reports. A key can
be written and replaced; it is never read back through the API. `GET` on a
provider returns `{"key_set": true, "hint": "sk-…4f2a"}` and nothing more.

Schema changes are forward-only migrations under `core/migrations/`, applied on
startup inside a transaction, with the schema version recorded in
`PRAGMA user_version`. No migration may delete user content silently.

## 5. Event protocol

The UI never polls for progress. Runs and chat streams emit ordered events over
Server-Sent Events, and the same JSON shape is used everywhere so the frontend
has one reducer.

Envelope:

```json
{
  "seq": 7,
  "run_id": "run_01J8X...",
  "thread_id": "thr_01J8X...",
  "ts": "2026-12-17T10:00:03.412Z",
  "type": "tool.request",
  "payload": {}
}
```

`seq` is monotonic per run and starts at 1. `Last-Event-ID` on reconnect resumes
after that sequence number, served from a 1000-event in-memory ring buffer per
run. Replay does not survive an engine restart; after a restart the UI fetches
the run snapshot and resumes live events from the current tail.

| Event | Emitted when | Key payload |
| --- | --- | --- |
| `run.started` | run accepted and started | `goal`, `agent_ids`, `provider_id`, `model`, `max_steps` |
| `agent.step` | an agent finishes one step | `agent_id`, `step_index`, `phase` (`plan`/`act`/`review`/`synthesize`), `summary`, `usage` |
| `tool.request` | a tool wants to run and needs approval | `request_id`, `tool`, `args_redacted`, `reason`, `risk` (`low`/`medium`/`high`), `expires_at` |
| `tool.approved` | approval granted | `request_id`, `tool`, `scope` (`once`/`run`/`always`), `by` (`user`/`policy`) |
| `tool.denied` | approval refused or policy blocked | `request_id`, `tool`, `reason`, `by` |
| `memory.used` | memories were injected into a prompt | `query`, `memory_ids`, `scores`, `injected_tokens` |
| `run.completed` | terminal | `result_message_id`, `summary`, `steps`, `duration_ms`, `usage` |
| `run.failed` | terminal | `error` `{code, message, retryable}`, `step_index` |
| `run.cancelled` | terminal | `by` (`user`/`timeout`), `at_step` |

Exactly one terminal event per run (`completed`, `failed`, or `cancelled`), then
the stream closes. A client that reaches end-of-stream without a terminal event
must treat the run as failed with `code: "stream_lost"` — silence is never
success.

Chat streams use the same envelope with `message.*` types
(`message.started`, `message.delta`, `message.completed`) and no `run.*` events.
Full schema, payload fields, and examples: [docs/API.md](docs/API.md).

Event types are additive. Adding a type is a minor change; renaming or
repurposing one is breaking. The UI ignores unknown types rather than crashing,
because a newer engine with an older UI is a normal state during development.

## 6. Security model

The honest version. This is a local app that runs tools on your files; v1 gives
you guardrails, not a sandbox in the OS-isolation sense.

1. **Confirm before irreversible or outward-facing actions.** Anything that
   sends data off the machine, spends money (paid API calls above a per-run
   budget), deletes, or writes outside the workspace requires an explicit
   approval. The approval is a specific request with specific arguments shown to
   the user — not "allow tools?".
2. **Workspace jail.** File tools resolve paths with `Path.resolve()` and reject
   anything that escapes the workspace root, including via symlinks and `..`.
   The jail is checked in the tool layer, not the UI, so a headless run gets the
   same enforcement.
3. **Command allowlist.** Terminal tool runs only known-safe executables with
   fixed argument shapes. No shell interpolation, no `cmd /c`, no pipes. Anything
   else is denied, not "confirmed".
4. **Audit everything that touched the machine.** Every tool request, decision,
   file write, and provider call is an audit row: timestamp, run, agent, action,
   target, decision, policy that decided it. Append-only from the app's
   perspective; the UI can read and export, not edit.
5. **No telemetry by default.** No analytics, no crash reporting upload, no
   update ping. Network egress is only to the provider the user configured, plus
   whatever the user explicitly asked the web tool to fetch.
6. **Secrets stay in the OS store.** Credential Manager via `keyring`; never in
   the db, config, logs, or argv.
7. **Loopback + token.** Engine binds `127.0.0.1` only, never `0.0.0.0`. Every
   `/api/*` call carries the per-launch bearer token; the token dies with the
   process.
8. **Prompt injection is a known hole.** Web and file content can try to steer
   the agent. Mitigation is structural (tools need approval, policy is enforced
   outside the model), not model-side trust. Do not claim prompt-injection
   immunity anywhere.

Not in v1, and docs must not imply otherwise: OS-level sandboxing
(AppContainer / restricted token / job objects), per-tool network policy, signed
plugin execution, multi-user separation. Those are post-1.0.

## 7. Multi-agent model on 4 GB VRAM

One model in memory, many roles. Parallel inference is off the table on this GPU,
so "multi-agent" means concurrency of *work*, not of *generation*.

- An **agent** is a role: name, system prompt, tool allowlist, step budget, and
  optional model override. It is configuration, not a process.
- The **orchestrator** runs `plan → delegate → run → review → synthesize`. It
  splits the goal into steps, assigns steps to agents, and merges results.
- The **model queue** serializes every generation request through a semaphore:
  concurrency 1 for local providers, configurable (default 3) for cloud. The
  local embedding path shares that same semaphore, because embeddings also load
  the GPU. Without this, two agents "working in parallel" thrash the card and
  everything gets slower than doing it serially.
- Genuine parallelism is limited to cheap non-model work: file reads, FTS
  lookups, path checks. Those may run concurrently.
- Every agent step is a normal `chat_stream` call with a different prompt. No
  hidden per-agent model weights, no fine-tuning, no separate context windows
  beyond what the provider supports.
- **Budgets are mandatory.** `max_steps` per run, token budget per run, wall
  clock cap. A run that exceeds any of them ends as `run.failed` with
  `code: "budget_exceeded"`. Runaway agent loops are the default failure mode of
  this design and the budgets are the only thing that stops them.

## 8. World Engine: what it is

The World Engine is Jeq's predictive component, not a second product. It is a
small predictive layer that makes the assistant feel like it knows what is about
to happen. Scope for v1:

- **Task state graph** — the run as nodes (steps) and edges (dependencies), with
  current position, not a latent embedding of anything.
- **Next-step prediction** — given the task type and recent steps, what the next
  step probably is.
- **Progress estimate** — a 0–1 number with a confidence band, computed from
  step counts, step types, and historical durations for similar runs.
- **Outcome prediction** — will this run finish or hit a budget/tool wall.
- **Calibration logging** — every prediction is stored next to what actually
  happened, so accuracy is measurable rather than asserted.

Implementation shape: hand-written features (task type, step index, tool usage,
error counts, elapsed time) plus a small learned predictor fit from local run
logs, with a heuristic prior when there is no history. The heuristic path must
always work; the learned path improves it.

### Non-claims

This is **not** Meta's JEPA, and it is not a learned world model in the research
sense. Specifically, this project does **not**:

- learn latent representations of future states, or predict in a latent space;
- model video, pixels, or physical dynamics;
- claim energy-based or joint-embedding predictive architectures;
- use the name "World Engine" to mean anything beyond the predictive layer
  described above.

Anyone writing docs, marketing copy, or a release note must keep that line. If a
sentence implies we built JEPA, it is wrong.

## 9. Decisions made here that PLAN.md leaves open

Recorded so nobody has to guess, and so a change is visible.

| Question | Decision | Why |
| --- | --- | --- |
| Who owns the auth token | Rust generates, passes via env var | argv is readable by other processes; env of a child is not |
| Unauthenticated dev mode | none — engine always requires a token | one code path, no config that accidentally ships open |
| Run streaming transport | `POST /runs` returns `202` + `events_url`, then `GET /runs/{id}/events` (SSE) | approvals and reconnects need a resumable channel; a POST-held stream cannot reconnect |
| Where storage lives | `core/storage.py` + `core/migrations/` | keeps PLAN's package list intact |
| Chat vs runs | chat is the single-agent path with `message.*` events; runs are the multi-agent path with `run.*` events | different lifecycles; one envelope, two vocabularies |
| Retry policy | 2 attempts, pre-first-token only | mid-stream retry duplicates text |
| Local model concurrency | semaphore 1, shared with embeddings | 4 GB VRAM |
| Run budgets | mandatory `max_steps`, token cap, wall clock | unbounded agent loops are the main failure mode |

## 10. What this design makes hard later

Named honestly, because these are the costs of the choices above.

- **Single-threaded model queue caps multi-agent speed.** With a 3B Q4 model,
  five agents doing five steps each is 25 serial generations. The timeline looks
  impressive and feels slow. Fixing it means either a smaller model, cloud
  providers, or real parallelism — all of which are product decisions, not
  refactors.
- **SSE + in-memory ring buffer loses history on restart.** Reconnect within a
  session is cheap; resuming a run across an engine restart is not supported and
  would need event persistence.
- **Workspace jail is not isolation.** A determined tool or a prompt-injected
  model still runs with the user's privileges. Post-1.0 work (AppContainer) is a
  different design, not an extension of this one.
- **One SQLite file is a single point of failure.** Corruption takes threads,
  memories, and audit together. Mitigation is WAL plus a periodic backup copy,
  and the backup path is on the M9 checklist.
- **Python sidecar packaging is the whole project's biggest risk.** If
  PyInstaller cannot bundle sqlite-vec cleanly, the fallback in PLAN §2.8 is
  moving orchestration to TypeScript/Rust. That is why M1 exists.
- **Predictive layer needs history to be useful.** On a fresh install every
  prediction is a heuristic, so the World Engine looks like a toy until enough
  runs exist. Do not ship it claiming accuracy before there is calibration data.
