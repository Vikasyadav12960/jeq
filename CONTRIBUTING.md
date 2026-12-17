# Contributing

Short version: small honest commits, one milestone at a time, nothing presented
as working until it was run on the reference machine.

The reference machine is the RTX 3050 laptop (4 GB VRAM, 15.3 GB RAM, Windows
11). If it does not pass there, it is not done — regardless of what it does on a
bigger box or in CI.

## Branching and commits

Trunk is `main`. `main` must always build and pass tests.

Branch names:

```
m0/scaffold              milestone work
feat/stream-cancel       a feature
fix/approval-double-fire a bug
docs/api-approvals       docs only
chore/ci-cache           tooling
```

Commits follow Conventional Commits:

```
feat(engine): stream ollama chat deltas over SSE
fix(engine): cancel provider task when the client disconnects
docs(api): specify approval expiry semantics
chore(repo): add ruff config
```

Rules:

- One logical change per commit. If the message needs "and", split it.
- The body explains **why**, not what — the diff already says what. If the change
  is not obvious from the diff, say what alternative you rejected.
- Never commit secrets, `.env`, `*.db`, or model weights. `.gitignore` covers the
  usual cases; check `git status` before committing.
- No `wip`, no `fix stuff`, no merge commits of unfinished work into `main`.
- Contract changes (`docs/API.md`, `ARCHITECTURE.md`) land in the same commit as
  the code that needs them, not a follow-up.

## Definition of done

A change is done when all of these are true. "It compiles" is not on the list
because it is the floor, not the bar.

1. **It actually runs.** The feature was exercised on the reference machine, with
   a real provider when the feature touches models. No mocked success in place of
   a real run.
2. **No fake functionality.** No hardcoded responses behind a real-looking UI, no
   endpoint returning canned JSON, no test that asserts `True`, no `TODO` that
   pretends to be implemented. If it is a stub, it says so in the UI and in the
   code (`NotImplementedError`, not `return {}`).
3. **Tests pass.** `uv run pytest` (engine) and the desktop checks below are green
   on the reference machine.
4. **Lint and types are clean.** Ruff and `tsc` are not advisory.
5. **The failure path was considered.** What happens when the provider is down,
   the run is cancelled, the user denies approval, the disk is full? At minimum,
   it does not hang and does not lie about state.
6. **Docs match the code.** New endpoint or event → `docs/API.md`. New decision →
   ADR. New risk → the risk register in `ROADMAP.md`.
7. **`echo` reviewed it** for milestone work, and open findings are resolved or
   explicitly accepted in writing.

## Ownership

Keep changes inside your area. Touching another area is fine when it is a
one-line fix; redesigning it is not — raise it instead.

| Area | Owner | Paths |
| --- | --- | --- |
| Architecture contracts, ADRs, event protocol | blueprint | `ARCHITECTURE.md`, `docs/`, `PLAN.md` (read-only for everyone else) |
| Engine core, models, agents, tools, memory | forge | `engine/` |
| UI, design system, 3D character | pixel | `desktop/src/` |
| Repo bootstrap, Tauri shell, packaging, CI, releases | ledger | `desktop/src-tauri/`, `.github/`, root tooling configs |
| Acceptance tests, E2E | probe | `engine/tests/`, `desktop/src/**/*.test.ts*`, `e2e/` |
| Keys, permissions, CSP, threat model | sentinel | `engine/app/security/`, CSP config |
| Docs, changelog, site copy | quill | `README.md`, `docs/` prose, `CHANGELOG.md` |
| Provider API research, external verification | scout | none (reports only) |
| Review | echo | none (reports only) |

Root markdown docs (`README.md`, `ARCHITECTURE.md`, `ROADMAP.md`,
`CONTRIBUTING.md`) and `docs/` belong to blueprint/quill. Do not edit `PLAN.md`
without asking zeroooo — it is the approved plan of record.

## Running the checks

### Engine

```bash
cd engine
uv sync                                   # create/refresh .venv (Python 3.11)
uv run uvicorn app.main:app --port 8765   # run it
uv run pytest                             # tests
uv run pytest -m "not live"               # skip anything needing a real model
uv run ruff check .
uv run ruff format --check .
uv run mypy app                           # if configured
```

Python must be 3.11. If `uv` picks 3.14, pin it: `uv python pin 3.11`.

### Desktop

```bash
cd desktop
pnpm install
pnpm dev                 # starts the engine + window (needs MSVC Build Tools)
pnpm typecheck
pnpm test
pnpm lint
pnpm build
```

Rust side, inside `desktop/src-tauri/`:

```bash
cargo fmt --check
cargo clippy -- -D warnings
```

> MSVC Build Tools + Windows SDK are required for anything that links Rust. If
> `cargo build` fails at link time, that is the missing C++ workload, not a code
> bug.

### Full check before a milestone closes

```bash
cd engine && uv run pytest && uv run ruff check .
cd ../desktop && pnpm typecheck && pnpm test && pnpm build
```

Plus the milestone's acceptance test from [ROADMAP.md](ROADMAP.md), with the
command and output pasted into the commit or PR.

## Tests: what is worth writing

- Provider adapters: fixture-based tests against recorded response shapes.
  Tag live calls `@pytest.mark.live`.
- Anything with a state machine (runs, approvals, cancellation): test the
  transitions, including the ugly ones — cancel while awaiting approval, approve
  after expiry, double-approve.
- Path handling: escape attempts (`..`, absolute paths, symlinks) belong in tests
  before they belong in a security review.
- Streaming: assert the terminal event always arrives. A stream that ends in
  silence is a bug class, not an edge case.

Not worth writing: tests that assert a constant, tests that mock the thing under
test, snapshot tests of the 3D scene.

## Things that will get a change rejected

- Adding a dependency that duplicates something already in the stack.
- Reintroducing the old product name. Canonical identifiers live in
  [ARCHITECTURE.md §1](ARCHITECTURE.md): Jeq, `jeq-engine`, `jeq-desktop`,
  `com.jeq.app`, `%APPDATA%/jeq/`, `JEQ_ENGINE_TOKEN`, `jeq:provider:<id>`.
- Adding abstraction for a requirement that does not exist yet.
- Reporting a milestone `done` without the acceptance test output.
- Any asset, name, or copy lifted from Jellico or 7frames_aryan. Everything here
  is original; "inspired by" lives in private notes only.
- Silently changing an API shape instead of updating `docs/API.md`.
- A `.unwrap()`/`panic!` on a path a user can reach, or an unhandled `except:`
  that swallows a provider error.
