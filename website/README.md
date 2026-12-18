# Jeq — landing site

Static marketing site for **Jeq**, the local-first desktop AI assistant by Vikas Katta.
Built with Vite, React, TypeScript and hand-written CSS. The 3D jelly character is
lazy-loaded (React Three Fiber + drei) after the text paints; a static SVG jelly
stands in while it loads, when WebGL is unavailable, or when the visitor prefers
reduced motion.

## Run locally

```bash
pnpm install
pnpm dev        # local dev server
pnpm typecheck  # tsc --noEmit
pnpm build      # typecheck + static build into dist/
pnpm preview    # serve dist/ locally
```

## Deploy to Cloudflare Pages

| Setting | Value |
| --- | --- |
| Framework preset | None (Vite) |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| Node version | 20 or newer |

No environment variables, redirects or server functions are needed. The output is
fully static and has no client-side router.

## What is on the page

- Hero with a procedural glossy jelly character, googly eyes that follow the
  pointer, blinking, idle squish, and a cycling role word (`Swap` or the
  "Make him a …" bar).
- Role picker ("Who he can be"), a small-bakery Tuesday timeline ("What he does"),
  the soft-blue team orbit ("How he splits"), the approval demo + trust cards
  ("You stay the boss"), six-question FAQ, final early-access CTA and footer.
- Early access is handled by email only: `asdfnewbie@gmail.com` with the
  subject `Get Jeq`. There is no installer download; the Windows 11 build is in
  development (engine foundation M0 is done, the desktop app and installer are
  still to come).
- Contact links in the footer: email, phone, LinkedIn, X and Instagram
  (`SOCIALS`, `EMAIL`, `PHONE` in `src/content.ts`).

## Structure

```
index.html                 meta, Open Graph/Twitter tags, noscript
public/favicon.svg         favicon
public/og.png              1200×630 social card
src/content.ts             all page copy, roles, timeline, FAQ, email helpers
src/App.tsx                shared active-role state
src/components/            Navbar, Hero, WhoSection, DaySection, SplitSection,
                           BossSection, FaqSection, FinalCta, Footer, doodles
src/three/JellyScene.tsx   lazy R3F scene (only loaded when 3D is allowed)
src/styles/                base tokens/nav/footer + one stylesheet per section
```

## Notes

- Fonts are self-hosted through `@fontsource` (Bagel Fat One for display, Plus
  Jakarta Sans for body). The display woff2 is preloaded from the same hashed
  asset the CSS uses.
- All motion uses transform/opacity, with `prefers-reduced-motion` honoured in CSS
  and via Motion's `MotionConfig reducedMotion="user"`.
- The 3D chunk is ~980 kB raw (~263 kB gzip) and is intentionally split out of
  the initial bundle. Add `chunkSizeWarningLimit` in `vite.config.ts` if you want
  the build log to stay quiet about it.
- `public/og.png` was generated at 1200×630 from a throwaway local page; re-run
  that capture if the hero copy or palette changes.
