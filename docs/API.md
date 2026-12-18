# Engine HTTP API — v1

The contract between the desktop app and the engine. The engine can be exercised
without the desktop app; this document is the only source of truth for shapes.

**Implementation status: partial (M1).** Implemented in `engine/`:
`GET /health` (M0), `POST /api/v1/engine/shutdown`, `GET /api/v1/settings`, and
`PATCH /api/v1/settings` (M1). Every other endpoint below is a specification.
Each is tagged with the milestone that delivers it. Until that milestone is
`done` in [ROADMAP.md](../ROADMAP.md), the endpoint does not exist — a route
that returns canned data while claiming to be implemented is a defect (see the
completion policy).

---

## 0. Conventions

### Base URL

```
http://127.0.0.1:<ephemeral>/api/v1
```

The port is chosen by the engine at startup and reported in the single stdout
handshake line (`{"event":"ready","port":51234,"version":"0.1.0","pid":12345}`)
— see [ARCHITECTURE.md §2](../ARCHITECTURE.md). Everything else the engine logs
goes to stderr. Clients must never hardcode a port. `/health` is outside the
version prefix.

### Authentication

Every `/api/*` request requires:

```
Authorization: Bearer <per-launch token>
```

The desktop shell generates a 32-byte hex token per launch and passes it in
`JEQ_ENGINE_TOKEN` (never argv or disk). A standalone engine generates one with
`secrets.token_hex(32)` when the variable is unset; a frozen executable refuses
to start without it. The token dies with the process. `/health` is the only
unauthenticated route, and it returns nothing sensitive. Missing or wrong token
→ `401 unauthorized` with `WWW-Authenticate: Bearer` and the error envelope:

```json
{"error":{"code":"unauthorized","message":"Missing or invalid bearer token.","details":{}}}
```

### Content

- Requests and responses are `application/json; charset=utf-8`.
- Streams are `text/event-stream`.
- Timestamps are ISO 8601 UTC with `Z`, e.g. `2026-12-17T10:00:03.412Z`.
- IDs are opaque strings with a type prefix: `thr_`, `msg_`, `run_`, `agt_`,
  `mem_`, `apr_`, `evt_`. Clients must treat them as opaque and must not parse
  or construct them.

### Pagination

List endpoints accept `?limit=<1..200>` (default 50) and `?cursor=<opaque>`.
Responses are `{ "items": [...], "next_cursor": "..." | null }`. `next_cursor`
is `null` on the last page. Cursors are opaque and expire with the engine
process.

### Errors

Non-2xx responses use one envelope:

```json
{
  "error": {
    "code": "thread_not_found",
    "message": "No thread with id thr_01J8XQ.",
    "details": {}
  }
}
```

`code` is stable and machine-readable; `message` is for humans and may change.
`details` is optional and endpoint-specific.

| HTTP | `code` examples | Meaning |
| --- | --- | --- |
| 400 | `bad_request` | malformed body, wrong types |
| 401 | `unauthorized` | missing/invalid token |
| 403 | `policy_denied` | policy blocked the action regardless of approval |
| 404 | `thread_not_found`, `run_not_found` | unknown id |
| 409 | `conflict`, `already_resolved` | state does not allow this (e.g. cancelling a finished run) |
| 410 | `approval_expired` | approval request timed out |
| 422 | `validation_failed` | semantically invalid (empty goal, unknown model) |
| 429 | `busy` | model queue saturated and the request opted out of waiting |
| 500 | `internal` | bug; report with the log line |
| 502 | `provider_error` | upstream provider returned an error |
| 503 | `provider_unavailable` | provider not reachable / not configured |

### Versioning rules

- Breaking changes bump the path (`/api/v2`). There is no `/api/v2` planned
  before 1.0.
- Within v1 these are **allowed** without a version bump: adding an endpoint,
  adding an optional request field, adding a response field, adding an event
  type, adding an error code.
- These are **breaking**: removing or renaming a field, changing a type, making
  an optional field required, changing the meaning of an existing event.
- Clients ignore unknown fields and unknown event types.

---

## 1. Endpoint index

| Method | Path | Milestone | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | **M0** | liveness + version, no auth |
| POST | `/api/v1/engine/shutdown` | **M1** | graceful engine exit (called by the desktop shell on window close) |
| GET | `/api/v1/settings` | **M1** | read non-secret app settings from `config.json` |
| PATCH | `/api/v1/settings` | **M1** | update non-secret app settings |
| GET | `/api/v1/models` | M3 | installed/available models, grouped by provider |
| GET | `/api/v1/providers` | M3 | configured providers, key status (no secrets) |
| PUT | `/api/v1/providers/{id}` | M3 | set non-secret provider config |
| PUT | `/api/v1/providers/{id}/secret` | M3 | write API key to Credential Manager |
| DELETE | `/api/v1/providers/{id}/secret` | M3 | clear stored key |
| POST | `/api/v1/providers/{id}/test` | M3 | connectivity + model availability check |
| GET | `/api/v1/threads` | M4 | list threads |
| POST | `/api/v1/threads` | M4 | create thread |
| GET | `/api/v1/threads/{id}` | M4 | thread with messages |
| PATCH | `/api/v1/threads/{id}` | M4 | rename / change model |
| DELETE | `/api/v1/threads/{id}` | M4 | delete thread and its messages |
| POST | `/api/v1/threads/{id}/messages` | M4 | send a message, stream the reply (SSE) |
| POST | `/api/v1/runs` | M5 | start a multi-agent run |
| GET | `/api/v1/runs` | M5 | list runs (optionally by thread) |
| GET | `/api/v1/runs/{id}` | M5 | run snapshot for reload/reconnect |
| GET | `/api/v1/runs/{id}/events` | M5 | run event stream (SSE, resumable) |
| POST | `/api/v1/runs/{id}/cancel` | M5 | request cancellation |
| POST | `/api/v1/runs/{id}/approvals` | M7 | approve or deny a pending tool request |
| GET | `/api/v1/agents` | M5 | list agent definitions |
| POST | `/api/v1/agents` | M5 | create agent |
| GET | `/api/v1/agents/{id}` | M5 | one agent |
| PATCH | `/api/v1/agents/{id}` | M5 | update agent |
| DELETE | `/api/v1/agents/{id}` | M5 | delete custom agent |
| GET | `/api/v1/memories` | M6 | list / search memories |
| POST | `/api/v1/memories` | M6 | create memory |
| GET | `/api/v1/memories/{id}` | M6 | one memory |
| PATCH | `/api/v1/memories/{id}` | M6 | edit content / tags |
| DELETE | `/api/v1/memories/{id}` | M6 | delete memory |
| GET | `/api/v1/audit` | M7 | audit log, filterable |

Rows marked **M3 addition** below were not in the original endpoint list but are
required for the Models screen to function (it must persist a base URL and write
a key). They are additive, not a re-scope.

---

## 2. Health — M0

```
GET /health
```

No auth. Must not touch the database, the network, or the model queue — it is a
liveness probe and must return in under 50 ms.

**200**

```json
{
  "status": "ok",
  "service": "jeq-engine",
  "version": "0.1.0"
}
```

M0 returns exactly these three fields. `uptime_s`, `db` (`"ok"` | `"degraded"` |
`"unavailable"`) and `pid` are added once storage exists (M4/M6) — until then
the engine reports no fake health data. The desktop app treats anything other
than `200` + `status: "ok"` as "engine failed to start" and shows the
startup-failure screen with captured stderr.

---

## 2.1 Engine shutdown — M1

```
POST /api/v1/engine/shutdown
```

Bearer required. No request body.

**202**

```json
{ "status": "shutting_down" }
```

The engine sets its graceful-exit flag as a background task after the response
is sent (uvicorn graceful timeout 2 s). The desktop shell calls this on window
close, waits up to 3 s, then kills the process tree if it has not exited. The
same shutdown runs when `JEQ_PARENT_PID` disappears (2 s poll) or on
SIGINT/SIGTERM. Nothing else is guaranteed to be delivered after the `202`.

---

## 2.2 Settings — M1

Non-secret app settings persisted in `%APPDATA%/jeq/config.json` (data dir
overridable with `JEQ_DATA_DIR`). API keys never live here — they go to Windows
Credential Manager in M3.

### Settings object

```json
{
  "default_provider": "ollama",
  "default_model": null,
  "workspace_root": "C:\\Users\\you\\AppData\\Roaming\\jeq\\workspace",
  "theme": "system",
  "onboarding_complete": false
}
```

| Field | Type | Default | Notes |
| --- | --- | --- | --- |
| `default_provider` | string | `"ollama"` | provider id; not validated against M3 providers yet |
| `default_model` | string \| null | `null` | `null` means "not chosen yet" |
| `workspace_root` | string | `<data_dir>/workspace` | absolute path; an empty stored value resolves to the default |
| `theme` | `system` · `light` · `dark` | `system` | |
| `onboarding_complete` | boolean | `false` | |

### GET /api/v1/settings

Bearer required. **200** returns the settings object above. A missing or corrupt
`config.json` reads as defaults (a corrupt file logs a warning to stderr) and
never fails the request. The directory is created lazily on the first write.

### PATCH /api/v1/settings

Bearer required. Request body is any subset of the settings fields:

```json
{ "theme": "dark", "onboarding_complete": true }
```

**200** returns the full settings object after the merge. Writes are atomic
(temp file in the data directory, then `os.replace`).

- Unknown field → `422 validation_failed` (typos are not silently ignored).
- A field whose name looks like a secret — case-insensitive substring `key`,
  `token`, `secret`, `password`, `credential`, `bearer`, or `authorization` —
  → `422 validation_failed` with `details.errors[0].type: "secret_field"`.
  Secrets belong in the OS credential store, never in `config.json`.
- `workspace_root: null` is rejected; `default_model: null` clears the model.
- Wrong value type, or a `theme` outside the three values → `422 validation_failed`.

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Field 'api_key' looks like a secret; secrets are never stored in config.json.",
    "details": { "errors": [{ "loc": "api_key", "type": "secret_field", "msg": "secret" }] }
  }
}
```

---

## 3. Models — M3

### GET /api/v1/models

Lists what the user can actually run. `?provider=ollama` filters; without it, all
configured providers are queried, and a provider that is down reports itself as
down rather than failing the whole request.

```json
{
  "providers": [
    {
      "id": "ollama",
      "kind": "ollama",
      "label": "Ollama",
      "base_url": "http://127.0.0.1:11434",
      "configured": true,
      "reachable": true,
      "error": null,
      "models": [
        {
          "id": "llama3.2:3b",
          "label": "llama3.2:3b",
          "context_window": 8192,
          "size_bytes": 2019393189,
          "quantization": "Q4_K_M",
          "supports": ["chat", "tools"]
        }
      ]
    },
    {
      "id": "anthropic",
      "kind": "anthropic",
      "label": "Anthropic",
      "base_url": null,
      "configured": false,
      "reachable": false,
      "error": { "code": "auth_failed", "message": "No API key stored." },
      "models": []
    }
  ]
}
```

Cloud providers may return `models: []` with `reachable: true` when the model
list is not queryable; the UI then offers manual model entry. This endpoint does
not download anything and does not warm a model.

### GET /api/v1/providers — M3 addition

Configured providers without model enumeration (fast, used by Settings).

```json
{
  "items": [
    {
      "id": "ollama",
      "kind": "ollama",
      "label": "Ollama",
      "base_url": "http://127.0.0.1:11434",
      "enabled": true,
      "key_set": false,
      "key_hint": null,
      "default_model": "llama3.2:3b"
    },
    {
      "id": "openai",
      "kind": "openai",
      "label": "OpenAI",
      "base_url": "https://api.openai.com/v1",
      "enabled": true,
      "key_set": true,
      "key_hint": "sk-…4f2a",
      "default_model": "gpt-4o-mini"
    }
  ]
}
```

### PUT /api/v1/providers/{id} — M3 addition

Non-secret config only. Sending `api_key` here is a `422` — keys go through the
secret endpoint so they never appear in a request log.

```json
{ "base_url": "http://127.0.0.1:1234/v1", "enabled": true, "default_model": "qwen2.5-coder:3b" }
```

**200** returns the provider object from `GET /providers`.

### PUT /api/v1/providers/{id}/secret — M3 addition

```json
{ "api_key": "sk-live-..." }
```

**200**

```json
{ "key_set": true, "hint": "sk-…4f2a" }
```

The key is written to Windows Credential Manager (target
`jeq:provider:<id>`) and is never echoed, logged, or stored in SQLite.
`hint` is derived at write time and is the only representation that ever leaves
the process.

### DELETE /api/v1/providers/{id}/secret — M3 addition

**204**, no body. Idempotent.

### POST /api/v1/providers/{id}/test

Cheap connectivity check, no generation.

```json
{ "model": "llama3.2:3b" }
```

`model` is optional; without it the test only checks reachability/auth.

**200**

```json
{ "ok": true, "latency_ms": 412, "model_available": true, "error": null }
```

**200 (failed test — not an HTTP error)**

```json
{
  "ok": false,
  "latency_ms": 3001,
  "model_available": false,
  "error": { "code": "unreachable", "message": "Connection refused on 127.0.0.1:11434.", "retryable": true }
}
```

A failed test is a successful API call: `200` with `ok: false`. Reserve `5xx` for
the engine itself breaking.

---

## 4. Threads and chat — M4

### Thread object

```json
{
  "id": "thr_01J8XQ7K3M",
  "title": "Changelog from 3 files",
  "system_prompt": null,
  "provider_id": "ollama",
  "model": "llama3.2:3b",
  "created_at": "2026-12-17T09:58:00.000Z",
  "updated_at": "2026-12-17T10:00:03.412Z",
  "message_count": 4
}
```

### Message object

```json
{
  "id": "msg_01J8XR2B9C",
  "thread_id": "thr_01J8XQ7K3M",
  "role": "assistant",
  "content": "Here is the changelog…",
  "status": "complete",
  "run_id": null,
  "usage": { "tokens_in": 812, "tokens_out": 240 },
  "created_at": "2026-12-17T10:00:03.412Z"
}
```

`role` ∈ `system | user | assistant | tool`. `status` ∈
`pending | streaming | complete | cancelled | error`. A cancelled or errored
message keeps its partial `content` — the UI shows it with a marker rather than
discarding what the user saw.

### GET /api/v1/threads

`?limit=&cursor=&q=` (`q` does an FTS5 title/content search).

```json
{
  "items": [
    {
      "id": "thr_01J8XQ7K3M",
      "title": "Changelog from 3 files",
      "provider_id": "ollama",
      "model": "llama3.2:3b",
      "created_at": "2026-12-17T09:58:00.000Z",
      "updated_at": "2026-12-17T10:00:03.412Z",
      "message_count": 4
    }
  ],
  "next_cursor": null
}
```

### POST /api/v1/threads

```json
{
  "title": "New chat",
  "system_prompt": null,
  "provider_id": "ollama",
  "model": "llama3.2:3b"
}
```

`title` defaults to `"New chat"`; `provider_id`/`model` default to the app's
current selection. **201** returns the thread object.

### GET /api/v1/threads/{id}

Thread object plus messages, oldest first:

```json
{
  "thread": { "id": "thr_01J8XQ7K3M", "title": "Changelog from 3 files", "...": "..." },
  "messages": [ { "id": "msg_01J8XR2B9C", "role": "user", "...": "..." } ]
}
```

Add `?limit=` for long threads; the default is the last 200 messages.

### PATCH /api/v1/threads/{id}

```json
{ "title": "Renamed", "system_prompt": "Be terse.", "provider_id": "lmstudio", "model": "qwen2.5-coder:3b" }
```

All fields optional. **200** returns the thread object. Changing provider/model
affects only subsequent messages.

### DELETE /api/v1/threads/{id}

**204**. Deletes the thread, its messages, and its run rows in one transaction.
Memories derived from the thread are kept (they are the user's knowledge, not the
thread's) — the UI must say so in the confirm dialog.

### POST /api/v1/threads/{id}/messages

Sends a user message and streams the assistant reply. This is the single-agent
path; it does not emit `run.*` events.

**Request**

```json
{ "content": "Turn these three files into a changelog.", "provider_id": null, "model": null }
```

`provider_id`/`model` override the thread's selection for this message only.

Regenerate (M4) reuses the same route:

```json
{ "regenerate_from": "msg_01J8XR2B9C" }
```

That drops the assistant message at/after that id and streams a fresh one. Exactly
one of `content` or `regenerate_from` must be present; both → `422`.

**Response** `200 text/event-stream`

```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
X-Accel-Buffering: no
```

Event sequence: `message.started` → `message.delta`* → `message.completed`, or
`stream.error` at any point after `message.started`. Payloads in §8.

**Cancel** — the client aborts the HTTP request. The engine notices the
disconnect, cancels the provider task, persists the partial message with
`status: "cancelled"`, and does not retry. There is no cancel endpoint for chat;
aborting the request *is* the cancel. This must be tested: aborting mid-stream
leaves no generation running in the engine.

**Context budget.** The engine trims oldest-first to fit the model's context
window, always keeping the system prompt and the newest message. When it trims,
it emits no extra event in v1 — the UI shows a subtle "older messages omitted"
note based on `usage.tokens_in` approaching the limit. (M6 adds a `memory.used`
event when memories are injected into chat.)

---

## 5. Runs — M5

A run is the multi-agent path. Same event envelope as chat, different vocabulary.

### Run object

```json
{
  "id": "run_01J8Y1M4QP",
  "thread_id": "thr_01J8XQ7K3M",
  "goal": "Summarize these 3 files into a changelog.",
  "status": "running",
  "provider_id": "ollama",
  "model": "llama3.2:3b",
  "agent_ids": ["agt_planner", "agt_writer"],
  "max_steps": 12,
  "steps_completed": 3,
  "approval_mode": "ask",
  "result_message_id": null,
  "error": null,
  "created_at": "2026-12-17T10:00:00.000Z",
  "started_at": "2026-12-17T10:00:00.120Z",
  "ended_at": null
}
```

`status` ∈ `queued | running | awaiting_approval | completed | failed | cancelled`.

### POST /api/v1/runs

```json
{
  "thread_id": "thr_01J8XQ7K3M",
  "goal": "Summarize these 3 files into a changelog.",
  "agent_ids": ["agt_planner", "agt_writer"],
  "provider_id": "ollama",
  "model": "llama3.2:3b",
  "max_steps": 12,
  "approval_mode": "ask",
  "budget": { "max_tokens": 40000, "max_seconds": 300 }
}
```

| Field | Required | Notes |
| --- | --- | --- |
| `goal` | yes | non-empty; the task statement |
| `thread_id` | no | when set, the final answer is written to that thread as a message |
| `agent_ids` | no | empty/omitted → orchestrator picks the default roster |
| `provider_id`, `model` | no | default to the thread or app selection |
| `max_steps` | no | default 12, hard cap 40 |
| `approval_mode` | no | `ask` (default) · `auto_safe` (auto-approve `low` risk only) · `deny_all` |
| `budget` | no | token and wall-clock caps; defaults 40k tokens / 300 s |

**202**

```json
{
  "run": { "id": "run_01J8Y1M4QP", "status": "queued", "...": "..." },
  "events_url": "/api/v1/runs/run_01J8Y1M4QP/events"
}
```

Why `202` and a separate stream URL: a run outlives a single HTTP request. The
client needs an id before it can reconnect, send approvals, or cancel, and it
needs a resumable channel if the window reloads mid-run.

### GET /api/v1/runs

`?thread_id=&status=&limit=&cursor=` → `{ "items": [Run], "next_cursor": null }`.

### GET /api/v1/runs/{id}

Snapshot for reload and reconnect: the run object plus the last 100 events.

```json
{
  "run": { "id": "run_01J8Y1M4QP", "...": "..." },
  "events": [ { "seq": 1, "type": "run.started", "...": "..." } ],
  "pending_approvals": [
    {
      "request_id": "apr_01J8Y2N7RT",
      "tool": "file.write",
      "args": { "path": "CHANGELOG.md", "bytes": 812 },
      "risk": "medium",
      "expires_at": "2026-12-17T10:05:00.000Z"
    }
  ]
}
```

`pending_approvals` is what makes a reloaded window usable: a run blocked on
approval must be recoverable, otherwise the user is stuck until timeout.

### GET /api/v1/runs/{id}/events

**SSE**, resumable.

```
GET /api/v1/runs/run_01J8Y1M4QP/events
Last-Event-ID: 7          (optional; resume after seq 7)
```

- Replays from the ring buffer, then streams live.
- If the run already finished and its events are still buffered, the stream
  replays everything and closes immediately.
- If the run finished and the buffer is gone (engine restart), the stream sends a
  single `run.failed`-shaped terminal event with `code: "stream_lost"` and closes.
  It never hangs open on a dead run.
- Keepalive comment (`: ping`) every 15 s so a dead connection is detectable.

### POST /api/v1/runs/{id}/cancel

```json
{ "reason": "wrong files" }
```

**202**

```json
{ "run_id": "run_01J8Y1M4QP", "status": "cancelling" }
```

Idempotent while the run is alive: cancelling twice is fine. Cancelling an
already-terminal run → `409 conflict`. Cancellation stops at the next step
boundary and always ends with `run.cancelled`; a cancel that never produces a
terminal event within 30 s escalates to `run.failed` with
`code: "cancel_timeout"`.

### POST /api/v1/runs/{id}/approvals — M7

```json
{
  "request_id": "apr_01J8Y2N7RT",
  "decision": "approve",
  "scope": "once",
  "note": null
}
```

| Field | Values |
| --- | --- |
| `decision` | `approve` · `deny` |
| `scope` | `once` (this request) · `run` (this tool for the rest of the run) · `always` (persist a policy rule — requires an extra confirm in the UI) |

**200**

```json
{ "request_id": "apr_01J8Y2N7RT", "decision": "approve", "scope": "once", "resolved_at": "2026-12-17T10:00:12.004Z" }
```

Errors: `409 already_resolved` if two windows race; `410 approval_expired` if the
request timed out (default 120 s, configurable); `404` for an unknown
`request_id` in this run. A `deny` always resolves the request — the agent is told
it was denied and must adapt or end the step. Denial never hangs the run.

---

## 6. Agents — M5

### Agent object

```json
{
  "id": "agt_writer",
  "name": "Writer",
  "role": "writer",
  "description": "Turns findings into the final answer.",
  "system_prompt": "You write concise technical prose. No marketing language.",
  "model_override": null,
  "tools": ["file.read", "memory.search"],
  "max_steps": 4,
  "builtin": true,
  "created_at": "2026-12-17T09:00:00.000Z",
  "updated_at": "2026-12-17T09:00:00.000Z"
}
```

`role` is a free-form label used by the orchestrator's delegation heuristics
(`planner`, `researcher`, `writer`, `reviewer`, `custom`). `tools` is an
allowlist; an agent can never call a tool it does not list, regardless of what the
model emits. `builtin: true` agents can be edited but not deleted.

### GET /api/v1/agents → `{ "items": [Agent] }`

No pagination; the roster is small by design.

### POST /api/v1/agents

```json
{
  "name": "Fact checker",
  "role": "reviewer",
  "description": "Checks claims against memory.",
  "system_prompt": "Flag unsupported claims. Cite memory ids.",
  "tools": ["memory.search"],
  "max_steps": 3
}
```

**201** returns the agent. `422` if `tools` contains an unknown tool id or
`max_steps` exceeds 20.

### GET /api/v1/agents/{id} → Agent. `PATCH` accepts any mutable field, returns
Agent. `DELETE` → `204`, or `409 builtin_agent` for builtins.

---

## 7. Memories — M6

### Memory object

```json
{
  "id": "mem_01J8Z4T2VX",
  "content": "The user prefers changelogs grouped by area, not by commit.",
  "kind": "explicit",
  "tags": ["preferences", "changelog"],
  "source_thread_id": null,
  "embedding_model": "nomic-embed-text",
  "created_at": "2026-12-17T09:30:00.000Z",
  "updated_at": "2026-12-17T09:30:00.000Z"
}
```

`kind` ∈ `explicit` (user wrote it) · `summary` (engine summarized a thread) ·
`fact` (extracted during a run). Only `explicit` memories are created without the
user's involvement being visible; `summary` and `fact` memories are always
visible and deletable in the Memory screen.

### GET /api/v1/memories

`?q=<text>&kind=&tag=&limit=&cursor=`

- `q` present → hybrid retrieval: FTS5 (BM25) + sqlite-vec cosine, fused by rank,
  returned with `score`.
- `q` absent → newest first, no `score`.

```json
{
  "items": [
    {
      "id": "mem_01J8Z4T2VX",
      "content": "The user prefers changelogs grouped by area, not by commit.",
      "kind": "explicit",
      "tags": ["preferences", "changelog"],
      "score": 0.83,
      "match": "fts+vec",
      "created_at": "2026-12-17T09:30:00.000Z"
    }
  ],
  "next_cursor": null
}
```

`match` ∈ `fts` · `vec` · `fts+vec` — useful when debugging retrieval quality and
honest about which path actually fired (if embeddings are unavailable, it is
`fts` only).

### POST /api/v1/memories

```json
{ "content": "Prefers changelogs grouped by area.", "kind": "explicit", "tags": ["preferences"] }
```

**201** returns the memory. Embedding is computed synchronously; if the embedding
provider is down, the memory is stored with `embedding_model: null` and is
searchable by FTS only. Storing a memory never fails because of the GPU.

### GET /api/v1/memories/{id} → Memory. `PATCH` accepts `content`, `tags`
(re-embeds on content change). `DELETE` → `204`, and removes the FTS row, the
vector row, and the memory in one transaction.

### Context injection

When a chat message or run step is assembled, the engine retrieves the top-k
memories above a similarity threshold, injects them, and emits `memory.used`
(runs) or includes the ids in the message metadata (chat). Injection is
controllable per thread and globally via settings; the toggle must be verifiable —
turning it off means no memory content appears in the outbound prompt. Cloud
providers make this a data-egress decision, so the UI states it plainly.

---

## 8. SSE event schema

One envelope for every event, on both chat and run streams.

### Envelope

```json
{
  "seq": 7,
  "run_id": "run_01J8Y1M4QP",
  "thread_id": "thr_01J8XQ7K3M",
  "ts": "2026-12-17T10:00:03.412Z",
  "type": "tool.request",
  "payload": { }
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `seq` | integer ≥ 1 | monotonic per stream; used as the SSE `id:` for `Last-Event-ID` |
| `run_id` | string \| null | null on chat streams |
| `thread_id` | string \| null | null for runs not attached to a thread |
| `ts` | string | ISO 8601 UTC |
| `type` | string | see tables below |
| `payload` | object | type-specific |

Wire format:

```
id: 7
event: tool.request
data: {"seq":7,"run_id":"run_01J8Y1M4QP","thread_id":"thr_01J8XQ7K3M","ts":"2026-12-17T10:00:03.412Z","type":"tool.request","payload":{"request_id":"apr_01J8Y2N7RT","tool":"file.write","args_redacted":{"path":"CHANGELOG.md","bytes":812},"reason":"Write the changelog to the workspace.","risk":"medium","expires_at":"2026-12-17T10:05:00.000Z"}}

```

`event:` mirrors `data.type` so a plain `EventSource` can be used without parsing
first. One JSON object per `data:` line, no multi-line data.

### Run event payloads

**`run.started`**

```json
{ "goal": "Summarize these 3 files into a changelog.", "agent_ids": ["agt_planner","agt_writer"], "provider_id": "ollama", "model": "llama3.2:3b", "max_steps": 12 }
```

**`agent.step`**

```json
{
  "agent_id": "agt_planner",
  "step_index": 1,
  "phase": "plan",
  "summary": "Split into: read 3 files, draft, review.",
  "usage": { "tokens_in": 640, "tokens_out": 120 },
  "duration_ms": 1840
}
```

`phase` ∈ `plan` · `act` · `review` · `synthesize`. `summary` is model-generated
text truncated to 500 chars for the timeline — it is display text, never
re-parsed by the engine.

**`tool.request`**

```json
{
  "request_id": "apr_01J8Y2N7RT",
  "tool": "file.write",
  "args_redacted": { "path": "CHANGELOG.md", "bytes": 812 },
  "reason": "Write the changelog to the workspace.",
  "risk": "medium",
  "expires_at": "2026-12-17T10:05:00.000Z"
}
```

`args_redacted` always includes the full argument shape except secret-looking
values, which are replaced with `"***"`. The UI must show real arguments for file
paths and commands — an approval the user cannot read is not a confirmation.

**`tool.approved`**

```json
{ "request_id": "apr_01J8Y2N7RT", "tool": "file.write", "scope": "once", "by": "user" }
```

**`tool.denied`**

```json
{ "request_id": "apr_01J8Y2N7RT", "tool": "file.write", "reason": "User denied.", "by": "user" }
```

`by` ∈ `user` · `policy`. `reason` is presentational; the agent receives a
separate structured denial.

**`memory.used`**

```json
{
  "query": "changelog format preferences",
  "memory_ids": ["mem_01J8Z4T2VX"],
  "scores": [0.83],
  "injected_tokens": 42
}
```

Emitted once per step that injected memory, not per memory.

**`run.completed`**

```json
{
  "result_message_id": "msg_01J8Y5C8WW",
  "summary": "Wrote CHANGELOG.md covering 3 areas.",
  "steps": 6,
  "duration_ms": 41230,
  "usage": { "tokens_in": 12840, "tokens_out": 3110 }
}
```

**`run.failed`**

```json
{ "error": { "code": "budget_exceeded", "message": "Step budget of 12 exhausted.", "retryable": false }, "step_index": 12 }
```

`code` ∈ `budget_exceeded` · `provider_error` · `provider_unavailable` ·
`tool_failed` · `policy_denied` · `stream_lost` · `cancel_timeout` · `internal`.

**`run.cancelled`**

```json
{ "by": "user", "at_step": 4 }
```

`by` ∈ `user` · `timeout`.

Exactly one terminal event per run. After it, the stream closes.

### Chat event payloads

**`message.started`**

```json
{ "message_id": "msg_01J8XR2B9C", "provider_id": "ollama", "model": "llama3.2:3b" }
```

**`message.delta`**

```json
{ "message_id": "msg_01J8XR2B9C", "text": "Here is the " }
```

Deltas are appended verbatim; clients must not assume word or line boundaries.

**`message.completed`**

```json
{
  "message_id": "msg_01J8XR2B9C",
  "finish_reason": "stop",
  "usage": { "tokens_in": 812, "tokens_out": 240 },
  "memory_ids": []
}
```

`finish_reason` ∈ `stop` · `length` · `cancelled` · `error`.

**`stream.error`**

```json
{ "error": { "code": "provider_unavailable", "message": "Ollama stopped responding.", "retryable": true }, "message_id": "msg_01J8XR2B9C", "partial": true }
```

`partial: true` means text was already delivered and is preserved on the message
record. The UI offers retry rather than silently re-sending.

---

## 9. Audit — M7

### GET /api/v1/audit

`?since=<iso>&until=<iso>&run_id=&tool=&decision=&limit=&cursor=`

```json
{
  "items": [
    {
      "id": "evt_01J8Y2P0AB",
      "ts": "2026-12-17T10:00:12.004Z",
      "run_id": "run_01J8Y1M4QP",
      "agent_id": "agt_writer",
      "kind": "tool.approved",
      "action": "file.write",
      "target": "workspace/CHANGELOG.md",
      "decision": "approve",
      "policy": "user_confirmation",
      "detail": { "scope": "once", "bytes": 812 }
    }
  ],
  "next_cursor": null
}
```

| Field | Notes |
| --- | --- |
| `kind` | `tool.request` · `tool.approved` · `tool.denied` · `fs.write` · `fs.read` · `terminal.exec` · `provider.call` · `memory.write` · `memory.delete` · `secret.write` |
| `decision` | `allow` · `deny` · `approve` · `null` |
| `policy` | which rule decided: `workspace_jail` · `command_allowlist` · `user_confirmation` · `auto_safe` · `deny_all` |
| `detail` | redacted; never contains keys or full file contents |

Audit rows are append-only through the API: there is no `PATCH` or `DELETE`.
Retention defaults to 90 days with a setting to keep forever; export is
`GET /api/v1/audit?format=jsonl` (streamed) so the user can take their log with
them.

---

## 10. Worked example: one run, end to end

Goal: "Summarize these 3 files into a changelog."

```
1. POST /api/v1/runs                → 202 { run.id, events_url }
2. GET  .../events                  → SSE opens

   seq 1  run.started        { goal, agent_ids: [planner, writer], max_steps: 12 }
   seq 2  agent.step         { planner, step 1, phase: plan, summary: "3 steps: read, draft, review" }
   seq 3  agent.step         { planner, step 2, phase: act, summary: "Delegating file reads" }
   seq 4  agent.step         { writer,  step 3, phase: act, summary: "Drafting changelog" }
   seq 5  memory.used        { query: "changelog format", memory_ids: [mem_…], scores: [0.83] }
   seq 6  tool.request       { apr_…, tool: file.write, args: {path: CHANGELOG.md}, risk: medium, expires_at }
            └─ UI blocks on the approval card; run status → awaiting_approval
3. POST .../approvals        → 200 { decision: approve, scope: once }
   seq 7  tool.approved      { apr_…, scope: once, by: user }
   seq 8  agent.step         { writer, step 4, phase: review, summary: "3 areas covered" }
   seq 9  agent.step         { writer, step 5, phase: synthesize, summary: "Final answer" }
   seq 10 run.completed      { result_message_id, steps: 6, duration_ms: 41230, usage }
4. stream closes
```

Failure variants on the same path:

- `seq 6` never approved → at `expires_at` the engine emits `tool.denied`
  (`by: policy`, reason `approval_expired`), the agent adapts or ends, and the run
  finishes as `completed` or `failed`. It does not hang.
- Provider dies at `seq 3` → `run.failed { code: provider_unavailable,
  retryable: true }`; the UI offers retry, which is a **new** run (new id), not a
  resumed one.
- User hits cancel at `seq 5` → `run.cancelled { by: user, at_step: 3 }`; no
  further steps run; the partial timeline stays visible.
- Window reloads at `seq 6` → `GET /runs/{id}` returns `pending_approvals`, so
  the approval card comes back instead of a stuck spinner.

---

## 11. Not in v1

Deliberately out of scope, so nobody designs UI against them:

- WebSocket transport (SSE is enough and reconnects for free).
- Server-push for anything other than runs and chat (no global event bus to the
  UI; settings changes are pull-on-focus).
- Batch/embedding backfill endpoints (the engine does this internally).
- Plugin or third-party tool registration over HTTP.
- Multi-user auth, remote access, or binding to anything other than `127.0.0.1`.
