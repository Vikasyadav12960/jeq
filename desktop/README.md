# Jeq — Desktop

Tauri 2 + React 19 + TypeScript + Vite + Tailwind CSS v4 desktop shell for Jeq.

Current state: **M0 scaffold**. This package contains the window shell and
styling baseline only. The engine, model providers, agents, memory, and tools
are not connected yet.

## Prerequisites

- Node.js `>= 22.12` (verified on `22.23.1`)
- pnpm `12.26.0` (pinned through `packageManager` in `package.json`)
- Rust 1.85+ (edition 2024; verified with `cargo 1.100.1` on `PATH`)
- Visual Studio Build Tools with **Desktop development with C++** and the
  Windows SDK — **currently installing**; Rust linking cannot succeed until
  that install finishes
- Microsoft Edge WebView2 Runtime (already present on Windows 11)

## Commands

Run from `desktop/`:

| Command | What it does |
| --- | --- |
| `pnpm install` | Install dependencies from `pnpm-lock.yaml` |
| `pnpm dev` | Start Vite only at `http://localhost:1420` (renderer in a browser) |
| `pnpm typecheck` | Run `tsc --noEmit` |
| `pnpm build` | Typecheck, then build the frontend to `dist/` |
| `pnpm preview` | Serve the built `dist/` locally (default `http://localhost:4173`) |
| `pnpm tauri dev` | Start Vite and open the native Tauri window (requires MSVC Build Tools) |
| `pnpm tauri build` | Build the native executable (requires MSVC Build Tools) |

`pnpm dev` alone does not open a desktop window. Use `pnpm tauri dev` once the
MSVC Build Tools and Windows SDK installation has completed.

## Layout

```text
desktop/
  index.html               Vite entry, dark base background, title "Jeq"
  public/favicon.svg       Browser favicon
  src/
    main.tsx               React entry
    App.tsx                M0 placeholder shell
    styles.css             Tailwind CSS v4 import and design tokens
  src-tauri/
    Cargo.toml             package `jeq`, lib `jeq_lib`; tauri 2 + tauri-build 2
    Cargo.lock             Resolved Rust dependency graph
    build.rs               tauri-build hook
    tauri.conf.json        productName "Jeq", identifier com.jeq.app, window 1280x800
    capabilities/default.json  main-window capability with core:default
    icons/                 Generated icon set plus the SVG source
    src/main.rs            Native binary entry
    src/lib.rs             Tauri builder
```

## M0 notes and known gaps

- **Rust compile is not verified yet.** The MSVC Build Tools and Windows SDK
  install is still in progress. The Rust files are scaffolded for Tauri 2 and
  `Cargo.lock` resolves, but `cargo build`, `cargo check`, `pnpm tauri dev`,
  and `pnpm tauri build` have not been run.
- **Icons are generated.** `src-tauri/icons/app-icon.svg` is the source; the
  set was produced with `pnpm tauri icon src-tauri/icons/app-icon.svg`.
  `tauri-build` requires `icons/icon.ico` on Windows even when bundling is
  disabled, so the icon set is included. The `android/` and `ios/` folders in
  `icons/` are unused at M0.
- **Installer bundling is off.** `bundle.active` is `false` in
  `src-tauri/tauri.conf.json`, so `pnpm tauri build` only builds the
  executable. Enable bundling when installer work starts.
- **CSP is open for now.** `app.security.csp` is `null` for the scaffold. Set
  an explicit policy before loading engine content or exposing IPC.
- **`custom-protocol` feature mapping.** Tauri 2 handles the custom protocol
  without requiring the app-level Cargo feature. The `[features]` entry is
  kept so tooling that passes `--features custom-protocol` still resolves.
- **Dependency pins.** Frontend packages are pinned exactly in `package.json`
  and locked in `pnpm-lock.yaml`; Rust crates are pinned in `Cargo.toml` and
  locked in `src-tauri/Cargo.lock`.
