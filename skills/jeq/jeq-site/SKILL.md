---
name: jeq-site
description: Use when editing the Jeq public landing site in website/ — structure, design tokens, honest copy, contact details, performance budget, single root .gitignore, and verification.
version: 0.1.0
---

# Jeq Public Site

`website/` is the static Vite + React 19 + TypeScript landing page for Jeq,
deployable as `dist/` to any static host (Cloudflare Pages settings in
`website/README.md`). The desktop app UI lives in `desktop/` — the two have
separate `index.html` entry files because they are two separate Vite apps.
Do not merge or delete either entry.

## Page structure

Sticky glass pill nav → hero with 3D jelly and cycling role word → "One agent
instead of sixteen." role picker → "He changes with your day." bakery
timeline → "Too big for one? He splits." → "You stay the boss." approval
demo + trust cards → FAQ accordion → "Take him home." early-access CTA →
footer with contact links. Keep anchors `#top`, `#who`, `#day`, `#team`,
`#questions`, `#get` stable.

## Copy rules (honest, not hype)

- Jeq is **in active development**. No installer exists yet. "Get Jeq" is an
  early-list email to `asdfnewbie@gmail.com` (subject `Get Jeq`); the CTA
  form may prefill the role in the mail body. Never claim a download works.
- Milestone status on the page must match `ROADMAP.md`. M0 is done; do not
  print "M0 + M1 done" unless both are marked verified.
- Local-first is the default; cloud providers only receive what the user
  sends with their own key. Never claim OS-level sandboxing or JEPA.
- Creator: **Vikas Katta**. Contact details (single source in
  `src/content.ts`): `EMAIL`, `PHONE`, `SOCIALS` (LinkedIn, X, Instagram).
  Do not invent extra links or credentials.
- Original copy and assets only. No Jellico or third-party character art, no
  "inspired by" credit on the page.

## Design tokens and rules

- Self-hosted fonts via `@fontsource` (Bagel Fat One display, Plus Jakarta
  Sans body); preload the display woff2 from the same hashed asset the CSS
  uses.
- Warm cream base `#fff4f5`, amber hero `#ffcb45`, saturated section colours
  per role, deep ink text tinted to the section hue (never pure black).
- CSS lives in `src/styles/` — `base.css` has tokens, reset, shared
  components, nav, footer; one stylesheet per section. Reuse the existing
  variables and easings; do not add Tailwind or a UI kit.
- Hero uses `100svh` min-height; page never scrolls sideways
  (`overflow-x: hidden` on html/body plus real layout checks); pill buttons
  never wrap; visible `:focus-visible` rings; skip link to `#main`; semantic
  headings; accordions use `aria-expanded`/`aria-controls`; async status
  messages use `role="status"`/`aria-live`.
- Motion: animate transform/opacity, respect `prefers-reduced-motion` in CSS
  and through `MotionConfig reducedMotion="user"`. Load the R3F scene lazily;
  a failed chunk, missing WebGL or reduced motion falls back to the static SVG
  jelly.
- Bundle budget: initial JS ≈ 120 kB gzip; the 3D chunk (≈ 260 kB gzip) is
  split out. No new runtime dependency without a clear reason.

## Repo hygiene

- There is **one** `.gitignore` at the repo root. Do not add per-package
  `.gitignore` files (root already ignores `node_modules/`, `dist/`,
  `.preview/`, `*.local`, logs, OS junk).
- Do not mention QA tooling (Playwright or similar) anywhere in the site
  files or docs. Run browser checks from a temp directory, not inside the
  repo.
- Keep `website/README.md` in step with build/deploy settings and contact
  changes.

## Verify before calling it done

```powershell
cd website
pnpm exec tsc --noEmit
pnpm build
pnpm preview --port 4173 --strictPort
```

In a real browser: console errors = 0; no horizontal overflow at 1440×900
and 390×844; mobile menu opens, closes on Escape and outside click; Swap
cycles roles; typing a role updates hero word and CTA mailto; role tabs
switch the card; FAQ toggles aria-expanded; approval demo shows sent vs held;
copy-email works; footer links match `EMAIL`, `PHONE` and `SOCIALS`; 3D
disintegration fires on role changes; reduced-motion shows the static jelly.
