---
name: jeq-particle-jelly
description: Use when building or changing Jeq's jelly character, mascot icons, or effects on the public website and in the desktop app — glossy 3D look, particle disintegration, electric arcs, role colour swaps, and low-power fallbacks.
version: 0.1.0
---

# Jeq Particle Jelly

Jeq's visual signature is a glossy jelly character that changes shape and role.
The hero is real 3D (React Three Fiber); the smaller mascots are 3D-styled
icons with a Canvas2D particle effect on top. Both must survive low-power and
reduced-motion paths.

## Rules that never bend

1. **Original assets only.** Procedural geometry, shaders, SVG and particle
   code written for this repo. Never copy Jellico characters, art, or copy.
2. **One WebGL context.** Only the hero `JellyScene` gets a WebGL canvas. The
   smaller icons use Canvas2D particles so the page never burns through the
   browser's context limit or the RTX 3050 laptop's GPU.
3. **Animate transform, opacity and colour.** No layout animation, no per-frame
   allocations in `useFrame`, DPR capped at 2, buffers preallocated, geometries
   and materials disposed on unmount. Canvas2D effects run their rAF loop only
   while active and stop off-screen.
4. **Reduced motion = static 3D.** `prefers-reduced-motion: reduce` shows the
   static glossy jelly (`JellyFallback` / styled `JellyDoodle`) with no
   dissolve, no bounce and no camera drift.
5. **Fail open, never blank.** Missing WebGL, a failed lazy chunk, or a lost
   context falls back to the static SVG jelly. A boundary catches render
   errors so the page never goes blank.
6. **Keep the face.** Googly eyes, smile, palette and role accessories stay
   readable. A particle cloud that loses the character is a regression.

## Colour and material

- Palettes live in `website/src/content.ts` (`color`, `colorDark`,
  `colorLight`, `tint`, `ink`). Pass them as props; never hard-code a role
  colour in a component.
- Hero material: `MeshPhysicalMaterial` with clearcoat, light transmission,
  sheen tinted by the palette, plus a `Lightformer` environment for specular
  highlights. Body geometry is a squashed pear/gumdrop sphere with gentle
  lobes; the curl is a `TubeGeometry` along a `CatmullRomCurve3`.
- Small icons: deep radial gradient, bright upper-left highlight, darker lower
  rim, soft tinted drop shadow, translucent accessory highlights. Depth comes
  from light direction and shadow, not from filters that blur text.

## Particle disintegration (the "pull hard and a piece comes off" moment)

Trigger: a role change (Swap button, typed role, role card pick), or a
scroll-in / hover / tap on a mascot with a short cooldown. Not on a loop.

Phases (about 1 second total):

1. **Charge (~0.08 s):** body squashes slightly, a crisp white rim flash.
2. **Burst (~0.3 s):** particles peel off the silhouette with per-particle
   delay and velocity, turbulence pushes them outward, gravity pulls lightly.
   A few jagged electric arcs (2–5 segments, 2–3 px, white-hot core + palette
   light halo) flicker between nearby particles for 2–4 frames each.
3. **Reform (~0.55 s):** particles ease back to their home positions with a
   spring-ish overshoot; body colour has already lerped to the new palette;
   body fades in from 0.05 s before the end.

Hero implementation notes (`website/src/three/JellyScene.tsx`):

- Sample particle homes once from the body geometry (deterministic seeded
  random so builds look the same).
- Store per-particle random velocity, delay, lifetime and turbulence seed in
  typed arrays.
- Draw particles as `THREE.Points` with a small round additive material; arcs
  as one dynamic `THREE.LineSegments` buffer updated only during the effect.
- Drive everything from `roleKey` change time; when idle, hide the points and
  arcs so the resting frame matches the normal jelly.

Canvas2D implementation notes (icons):

- Overlay canvas absolutely positioned over the SVG slot; `pointer-events:
  none`; `aria-hidden="true"`.
- Sample the blob silhouette analytically (the same pear outline as the SVG
  path) in palette colours; 180–320 particles is plenty at icon size.
- Resize with `ResizeObserver` + DPR (≤2). Cancel rAF and observers on unmount
  or when the icon leaves the viewport.
- Do not trigger more than two effects at the same time; a module-level queue
  or cooldown keeps the page calm.

## Verification checklist

- `pnpm exec tsc --noEmit` and `pnpm build` pass; initial JS stays near
  120 kB gzip and the 3D chunk stays lazy.
- Browser console: zero errors, zero WebGL context-lost warnings.
- At 1440×900 and 390×844: no horizontal overflow, no layout shift when the
  effect fires, interactions still work (Swap, role tabs, FAQ, approvals).
- Screenshot the hero mid-burst and a mascot mid-burst, plus the reduced-motion
  static state.
- Reduced motion: no dissolve animation, icons still look 3D and readable.
