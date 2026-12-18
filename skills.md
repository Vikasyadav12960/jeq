# Jeq — Motion & Graphics Skills

Curated open-source agent skills downloaded from GitHub for Jeq's visual work:
the 3D jelly character, the React/Tauri interface, the public website, and
launch/promo videos. Everything lives under [`skills/`](skills/) so any agent
working in this repo can read the relevant `SKILL.md` before touching motion.

These are reference skills, not runtime dependencies. They do not ship in the
Jeq installer.

> Downloaded 2026-12-17 from each repo's default branch (pinned commits below).
> All sources are MIT-licensed unless noted. Keep their license files intact.

## Sources

| Local folder | Repo | Commit | License |
| --- | --- | --- | --- |
| `skills/oakoss/` | [oakoss/agent-skills](https://github.com/oakoss/agent-skills) | `85e3a39` | MIT |
| `skills/jpeetz/` | [JPeetz/agent-skills](https://github.com/JPeetz/agent-skills) | `25c984b` | MIT (per SKILL.md frontmatter) |
| `skills/ipedrax/` | [IPedrax/motion-ui](https://github.com/IPedrax/motion-ui) | `9d4fb82` | MIT |
| `skills/frankxai/` | [frankxai/awesome-motion-design-agent-skills](https://github.com/frankxai/awesome-motion-design-agent-skills) | `f34fb25` | CC0-1.0 |
| `skills/c-jeril/` | [C-Jeril/framer-motion-skills](https://github.com/C-Jeril/framer-motion-skills) | `837d726` | MIT |
| `skills/iart/` | [iart-ai/motion-skills](https://github.com/iart-ai/motion-skills) | `eaa7341` | MIT |
| `skills/full-stack-skills/threejs/` | [full-stack-skills/threejs-skills](https://github.com/full-stack-skills/threejs-skills) | `b5e42f3` | Apache-2.0 |
| `skills/mort1d/` | [Mort1d/motion-graphics-skills](https://github.com/Mort1d/motion-graphics-skills) | `7f0c371` | MIT |

## Skill index

### 1. UI motion in the app (React + Tauri)

| Skill | Path | Use for |
| --- | --- | --- |
| `motion` | `skills/oakoss/motion/` | Motion (ex-Framer Motion): springs, gestures, layout animations, AnimatePresence, scroll effects |
| `css-animation-patterns` | `skills/oakoss/css-animation-patterns/` | Cheap CSS-only motion where a JS engine is overkill |
| `framer-motion-core` | `skills/c-jeril/framer-motion-core/` | Motion components, values, transforms, springs |
| `framer-motion-react` | `skills/c-jeril/framer-motion-react/` | AnimatePresence, layout, React integration |
| `framer-motion-variants` | `skills/c-jeril/framer-motion-variants/` | Variants, stagger, repeat, sequencing |
| `framer-motion-scroll` | `skills/c-jeril/framer-motion-scroll/` | Scroll-linked motion, parallax |
| `framer-motion-gestures` | `skills/c-jeril/framer-motion-gestures/` | Drag, tap, hover, focus |
| `framer-motion-layout` | `skills/c-jeril/framer-motion-layout/` | Shared layout transitions, `layoutId` |
| `web-motion-and-animation` | `skills/jpeetz/web-motion-and-animation/` | Choosing CSS vs GSAP, timelines, ScrollTrigger, reduced-motion, performance |
| `motion-ui` | `skills/ipedrax/motion-ui/` | Picking between Motion / GSAP / anime.js / Three.js for a given job |
| `motion-director` | `skills/frankxai/motion-director/` | Overall product-UI motion direction + stack choice |
| `site-motion-excellence-director` | `skills/frankxai/site-motion-excellence-director/` | Website motion direction (M11) |
| `web-motion-auditor` | `skills/frankxai/web-motion-auditor/` | Auditing motion quality and accessibility before release |

### 2. 3D jelly character (Three.js / React Three Fiber)

| Skill | Path | Use for |
| --- | --- | --- |
| `threejs` | `skills/oakoss/threejs/` | Three.js patterns |
| `threejs-scenes` / `threejs-camera` / `threejs-lights` | `skills/full-stack-skills/threejs/` | Scene, camera, lighting setup for the jelly |
| `threejs-geometries` / `threejs-materials` / `threejs-textures` | `skills/full-stack-skills/threejs/` | Jelly body mesh, glossy/translucent material, noise |
| `threejs-animation` | `skills/full-stack-skills/threejs/threejs-animation/` | Wobble, morph, split/melt timelines |
| `threejs-postprocessing` | `skills/full-stack-skills/threejs/threejs-postprocessing/` | Bloom/refraction/blur, if needed on the 3050 |
| `threejs-controls` / `threejs-helpers` / `threejs-math` / `threejs-renderers` / `threejs-objects` / `threejs-loaders` / `threejs-dev-setup` / `threejs-audio` / `threejs-node-tsl` / `threejs-webxr` | `skills/full-stack-skills/threejs/` | Supporting topics; read on demand |

### 3. Motion principles & art direction

| Skill | Path | Use for |
| --- | --- | --- |
| `animation-principles` | `skills/iart/animation-principles/` | Easing, timing, weight — motion that doesn't feel robotic |
| `motion-art-direction` | `skills/iart/motion-art-direction/` | Consistent motion language and pacing across the app |
| `html-explainer-video` / `animated-diagrams` / `anatomy` | see `skills/frankxai/` and `skills/iart/` | Explainer-style motion if we animate architecture/workflows |
| `motion-quality-rubric` | `skills/frankxai/rubrics/` | Scoring checklist for motion quality |

### 4. Launch / promo videos (M11)

| Skill | Path | Use for |
| --- | --- | --- |
| `motion-graphics` (showreel engine) | `skills/mort1d/motion-graphics/` | Code-rendered showreel-grade motion graphics with real motion blur and score (HTML scenes -> headless Chrome -> MP4) |
| `remotion-video` | `skills/iart/remotion-video/` and `skills/oakoss/remotion/` | Programmatic React video |
| `remotion-video-agent` | `skills/frankxai/remotion-video-agent/` | Remotion workflow |
| `repo-launch-video` | `skills/iart/repo-launch-video/` | 15–30s launch video from the repo README/code |
| `explainer-video` | `skills/iart/explainer-video/` | Narrated explainer |
| `javascript-animation` | `skills/iart/javascript-animation/` | Canvas-drawn animation + code-made music |
| `animated-infographic` | `skills/iart/animated-infographic/` | Stat cards / counters |
| `chart-animation` | `skills/iart/chart-animation/` | Animated charts |
| `lower-thirds` | `skills/iart/lower-thirds/` | Overlays |
| `talking-head-b-roll` | `skills/iart/talking-head-b-roll/` | B-roll over recording |
| `generative-media-director` | `skills/frankxai/generative-media-director/` | Generative media direction |

## Project skills (written for this repo)

These three live under [`skills/jeq/`](skills/jeq/) and are the ones to read
first when touching Jeq itself. They capture decisions already made in
[ARCHITECTURE.md](ARCHITECTURE.md) and [docs/API.md](docs/API.md) so a fresh
agent doesn't re-litigate them. Original work, MIT with the rest of Jeq.

| Skill | Path | Use for |
| --- | --- | --- |
| `jeq-particle-jelly` | `skills/jeq/jeq-particle-jelly/` | The hero 3D jelly and the 3D-styled mascot icons: material, palette props, particle disintegration + electric arcs on role change, reduced-motion and WebGL fallbacks, the one-context rule |
| `jeq-engine-backend` | `skills/jeq/jeq-engine-backend/` | Python sidecar work: loopback-only bind, per-launch bearer token, stdout ready handshake, parent-PID watchdog, settings store, graceful shutdown, PyInstaller smoke tests |
| `jeq-site` | `skills/jeq/jeq-site/` | The public landing page in `website/`: page structure, honest copy rules, contact single-source, design tokens, performance budget, single root `.gitignore`, browser verification |

Environment skills that pair with the list above (installed in the agent
runtime, not vendored here): `web-design-preferences` (always for frontend),
`web-design-guidelines` (UI review), and `design-taste-frontend` (art
direction for new pages and redesigns — original assets, plain language, real
responsive check).

## Rules of use for Jeq

1. **Load `web-design-preferences` first** for any frontend work; these motion
   skills layer on top of it, they don't replace it. For new site work also use
   `design-taste-frontend`, then check the result against
   `web-design-guidelines`.
2. **Respect `prefers-reduced-motion`** — every skill here treats the
   reduced-motion path as required, and so do we.
3. **Performance budget:** 60 fps on the RTX 3050 laptop and a usable fallback
   when WebGL is slow/unavailable. Animate transforms/opacity, not layout.
4. **Original assets only.** These skills teach technique; do not copy Jellico
   or any other project's art, copy, or character.
5. **Don't load all 50 at once.** Read only the skills relevant to the current
   milestone (M2: UI motion + Three.js; M11: video + site motion).

## Refreshing

```powershell
# example: re-fetch a source repo
git clone --depth 1 https://github.com/oakoss/agent-skills.git "$env:TEMP\oakoss"
Copy-Item "$env:TEMP\oakoss\skills\motion" "skills\oakoss\motion" -Recurse -Force
```

Re-check licenses before redistributing any of this content; the project itself
ships without these folders if a license requires it.
