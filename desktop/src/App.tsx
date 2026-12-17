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

export default function App() {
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

        <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-signal-300/20 bg-signal-300/10 px-3 py-1 text-xs font-medium tracking-wide text-signal-200">
          <span
            className="size-1.5 rounded-full bg-signal-300"
            aria-hidden="true"
          />
          M0 scaffold
        </span>
      </header>

      <main className="relative z-10 grid flex-1 place-items-center px-5 py-16 sm:px-8">
        <section className="w-full max-w-2xl">
          <p className="font-mono text-xs font-medium tracking-[0.18em] text-signal-300 uppercase">
            M0 / Foundation
          </p>
          <h1 className="mt-5 text-balance text-4xl font-semibold tracking-[-0.035em] text-mist-50 sm:text-5xl">
            Desktop shell online.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-mist-300">
            This is the M0 scaffold for Jeq. The Tauri window, React renderer,
            and Tailwind theme are in place. The engine, models, agents, memory,
            and tools are not connected yet.
          </p>

          <div className="mt-10 grid gap-6 border-t border-white/10 pt-6 text-sm sm:grid-cols-2 sm:gap-10">
            <div>
              <p className="font-medium text-mist-100">In this build</p>
              <p className="mt-1.5 leading-6 text-mist-400">
                Tauri 2 window, React 19 renderer, Tailwind CSS v4 theme, and
                the Vite build pipeline.
              </p>
            </div>
            <div>
              <p className="font-medium text-mist-100">Not connected yet</p>
              <p className="mt-1.5 leading-6 text-mist-400">
                Engine process, model providers, agents, memory, and tools.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 flex items-center justify-between gap-4 border-t border-white/10 px-5 py-4 text-xs text-mist-500 sm:px-8">
        <span>Local-first desktop AI assistant</span>
        <span className="font-mono">v0.1.0</span>
      </footer>
    </div>
  );
}
