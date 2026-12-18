import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";

type EngineStatus = "starting" | "ready" | "failed" | "stopped";

interface EngineInfo {
  status: EngineStatus;
  port: number | null;
  version: string | null;
  token: string | null;
  error: string | null;
}

type ApiCheck =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "ok"; detail: string }
  | { kind: "failed"; detail: string };

function useEngineInfo() {
  const [desktopOnly, setDesktopOnly] = useState(false);
  const [info, setInfo] = useState<EngineInfo | null>(null);

  useEffect(() => {
    if (!isTauri()) {
      setDesktopOnly(true);
      return;
    }

    let disposed = false;
    let unlisten: (() => void) | undefined;

    void (async () => {
      // Listen before the first read so a status change cannot slip between
      // the command response and event subscription.
      unlisten = await listen<EngineInfo>("engine-status", (event) => {
        if (!disposed) setInfo(event.payload);
      });
      try {
        const current = await invoke<EngineInfo>("engine_info");
        if (!disposed) setInfo(current);
      } catch (error) {
        if (!disposed) {
          setInfo({
            status: "failed",
            port: null,
            version: null,
            token: null,
            error: `engine_info command failed: ${String(error)}`,
          });
        }
      }
    })();

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return { desktopOnly, info };
}

const chipTone: Record<EngineStatus, string> = {
  starting:
    "border-signal-300/20 bg-signal-300/10 text-signal-200",
  ready: "border-signal-300/30 bg-signal-300/15 text-signal-200",
  failed: "border-rose-400/30 bg-rose-400/10 text-rose-200",
  stopped: "border-white/15 bg-white/5 text-mist-300",
};

const chipLabel: Record<EngineStatus, string> = {
  starting: "Starting engine…",
  ready: "Engine ready",
  failed: "Engine failed",
  stopped: "Engine stopped",
};

function BrandMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-8 shrink-0">
      <defs>
        <linearGradient
          id="jeq-mark"
          x1="10"
          y1="9"
          x2="23"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#a7f7ec" />
          <stop offset="1" stopColor="#3dbbc9" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#0d1a2b" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="8.25"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.12"
        strokeWidth="1.5"
      />
      <path
        d="M22 9.25V18.25C22 21.5 19.5 23.75 16 23.75C13 23.75 10.75 21.9 10 18.75"
        fill="none"
        stroke="url(#jeq-mark)"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-[0.14em] text-mist-500 uppercase">
        {label}
      </dt>
      <dd className="mt-1.5 font-mono text-sm text-mist-100">{value}</dd>
    </div>
  );
}

export default function App() {
  const { desktopOnly, info } = useEngineInfo();
  const [apiCheck, setApiCheck] = useState<ApiCheck>({ kind: "idle" });

  // Prove the token path end to end: one authenticated call from the webview.
  useEffect(() => {
    if (
      !info ||
      info.status !== "ready" ||
      info.port === null ||
      info.token === null
    ) {
      setApiCheck({ kind: "idle" });
      return;
    }

    const controller = new AbortController();
    setApiCheck({ kind: "checking" });
    void fetch(`http://127.0.0.1:${info.port}/api/v1/settings`, {
      headers: { Authorization: `Bearer ${info.token}` },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          setApiCheck({
            kind: "failed",
            detail: `GET /api/v1/settings → HTTP ${response.status}`,
          });
          return;
        }
        setApiCheck({
          kind: "ok",
          detail: "Authenticated request to /api/v1/settings succeeded.",
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setApiCheck({
          kind: "failed",
          detail: `GET /api/v1/settings failed: ${String(error)}`,
        });
      });

    return () => controller.abort();
  }, [info]);

  const status: EngineStatus | null = desktopOnly
    ? null
    : (info?.status ?? null);

  const chip = desktopOnly
    ? { label: "Desktop shell only", tone: "border-white/15 bg-white/5 text-mist-300" }
    : status
      ? { label: chipLabel[status], tone: chipTone[status] }
      : { label: "Connecting…", tone: chipTone.starting };

  return (
    <div className="relative flex min-h-svh flex-col overflow-x-hidden text-mist-100">
      <div className="shell-backdrop" aria-hidden="true" />

      <header className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark />
          <span className="truncate text-[15px] font-semibold tracking-tight text-mist-50">
            Jeq
          </span>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${chip.tone}`}
        >
          <span
            className="size-1.5 rounded-full bg-current"
            aria-hidden="true"
          />
          {chip.label}
        </span>
      </header>

      <main className="relative z-10 grid flex-1 place-items-center px-5 py-16 sm:px-8">
        <section className="w-full max-w-2xl">
          <p className="font-mono text-xs font-medium tracking-[0.18em] text-signal-300 uppercase">
            M1 / Engine sidecar
          </p>

          {desktopOnly ? (
            <>
              <h1 className="mt-5 text-balance text-4xl font-semibold tracking-[-0.035em] text-mist-50 sm:text-5xl">
                Desktop shell only.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-mist-300">
                This page is running in a plain browser preview, so the Rust
                shell and the local engine are not available. Launch the app
                with <code className="font-mono text-signal-200">pnpm tauri dev</code>{" "}
                or open the packaged build to start the engine.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-5 text-balance text-4xl font-semibold tracking-[-0.035em] text-mist-50 sm:text-5xl">
                {status === "ready"
                  ? "Engine ready."
                  : status === "failed"
                    ? "Engine failed to start."
                    : status === "stopped"
                      ? "Engine stopped."
                      : "Starting the engine."}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-mist-300">
                {status === "ready"
                  ? "The local engine is listening on loopback. The desktop shell holds the per-launch token in memory and passes it only through the engine's environment."
                  : status === "failed"
                    ? "The shell could not bring the engine up. The captured stderr tail is below; nothing is listening and no request will succeed until the engine starts."
                    : status === "stopped"
                      ? "The engine process has stopped. Restart the app to launch a fresh engine with a new token."
                      : "The shell is launching the engine and waiting for its ready handshake and health probe. This normally takes a few seconds."}
              </p>
            </>
          )}

          <dl className="mt-10 grid gap-6 border-t border-white/10 pt-6 text-sm sm:grid-cols-3 sm:gap-8">
            <Detail
              label="Status"
              value={desktopOnly ? "no shell" : (status ?? "connecting")}
            />
            <Detail
              label="Port"
              value={info?.port ? String(info.port) : "—"}
            />
            <Detail label="Version" value={info?.version ?? "—"} />
          </dl>

          {!desktopOnly && status === "ready" ? (
            <p className="mt-6 border-t border-white/10 pt-4 text-sm text-mist-400">
              <span className="font-medium text-mist-200">API check: </span>
              {apiCheck.kind === "checking"
                ? "calling /api/v1/settings with the launch token…"
                : apiCheck.kind === "ok"
                  ? apiCheck.detail
                  : apiCheck.kind === "failed"
                    ? apiCheck.detail
                    : "waiting for engine details."}
            </p>
          ) : null}

          {status === "failed" && info?.error ? (
            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="text-xs font-medium tracking-[0.14em] text-mist-500 uppercase">
                Engine error
              </p>
              <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-rose-400/20 bg-rose-950/20 p-4 font-mono text-xs leading-5 whitespace-pre-wrap text-rose-100">
                {info.error}
              </pre>
            </div>
          ) : null}
        </section>
      </main>

      <footer className="relative z-10 flex items-center justify-between gap-4 border-t border-white/10 px-5 py-4 text-xs text-mist-500 sm:px-8">
        <span>Local-first desktop AI assistant</span>
        <span className="font-mono">v0.1.0</span>
      </footer>
    </div>
  );
}
