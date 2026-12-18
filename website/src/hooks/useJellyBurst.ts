import { useCallback, useEffect, useRef } from 'react';

export interface JellyBurstPalette {
  main: string;
  light: string;
  dark: string;
}

interface JellyBurstOptions {
  canvasRef: { current: HTMLCanvasElement | null };
  hostRef: { current: HTMLElement | null };
  svgRef: { current: SVGSVGElement | null };
  palette: JellyBurstPalette;
  reduced: boolean;
}

const BLOB_PATH =
  'M130 52 C107 52 91 67 87 91 C82 117 61 136 59 163 C56 194 91 214 131 214 C174 214 205 193 201 160 C197 132 177 116 172 89 C167 66 151 52 130 52 Z';

const MAX_ACTIVE = 2;
const COOLDOWN = 1500;
const DURATION = 900;
const MAX_PARTICLES = 320;

let activeBursts = 0;

interface BlobSample {
  homeX: Float32Array;
  homeY: Float32Array;
  dirX: Float32Array;
  dirY: Float32Array;
  seed: Float32Array;
  size: Float32Array;
  delay: Float32Array;
  travel: Float32Array;
}

let blobSample: BlobSample | null = null;

function easeOutCubic(x: number) {
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(x: number) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function withAlpha(hex: string, alpha: number) {
  const clean = hex.trim();
  if (!clean.startsWith('#')) return clean;
  let value = clean.slice(1);
  if (value.length === 3) {
    value = value
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (value.length !== 6) return clean;
  const n = parseInt(value, 16);
  if (Number.isNaN(n)) return clean;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function getBlobSample(): BlobSample {
  if (blobSample) return blobSample;

  const homeX = new Float32Array(MAX_PARTICLES);
  const homeY = new Float32Array(MAX_PARTICLES);
  const dirX = new Float32Array(MAX_PARTICLES);
  const dirY = new Float32Array(MAX_PARTICLES);
  const seed = new Float32Array(MAX_PARTICLES);
  const size = new Float32Array(MAX_PARTICLES);
  const delay = new Float32Array(MAX_PARTICLES);
  const travel = new Float32Array(MAX_PARTICLES);

  // A real path gives us points on the silhouette, so the burst starts from
  // the same outline the SVG shows instead of a generic circle.
  const probe = document.createElement('canvas');
  probe.width = 260;
  probe.height = 260;
  const ctx = probe.getContext('2d');
  const path = new Path2D(BLOB_PATH);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.style.width = '0';
  svg.style.height = '0';
  svg.style.overflow = 'hidden';
  const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  pathEl.setAttribute('d', BLOB_PATH);
  svg.appendChild(pathEl);
  document.body.appendChild(svg);
  const total = pathEl.getTotalLength();

  const edgeCount = Math.floor(MAX_PARTICLES * 0.42);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    let x = 130;
    let y = 142;

    if (i < edgeCount && total > 0) {
      const point = pathEl.getPointAtLength(((i + Math.random() * 0.7) / edgeCount) * total);
      x = point.x;
      y = point.y;
    } else if (ctx) {
      for (let attempt = 0; attempt < 24; attempt++) {
        x = 58 + Math.random() * 144;
        y = 54 + Math.random() * 160;
        if (ctx.isPointInPath(path, x, y)) break;
      }
    }

    homeX[i] = x;
    homeY[i] = y;

    const dx = x - 130;
    const dy = y - 140;
    const len = Math.hypot(dx, dy);

    let nx: number;
    let ny: number;
    if (len < 6) {
      const angle = Math.random() * Math.PI * 2;
      nx = Math.cos(angle);
      ny = Math.sin(angle);
    } else {
      const tangent = (Math.random() - 0.5) * 0.85;
      nx = dx / len - (dy / len) * tangent;
      ny = dy / len + (dx / len) * tangent;
      const nlen = Math.hypot(nx, ny) || 1;
      nx /= nlen;
      ny /= nlen;
    }

    dirX[i] = nx;
    dirY[i] = ny;
    seed[i] = Math.random();
    size[i] = 2.2 + Math.random() * 3.0;
    delay[i] = Math.random() * 0.34;
    travel[i] = 26 + Math.random() * 58;
  }

  document.body.removeChild(svg);
  blobSample = { homeX, homeY, dirX, dirY, seed, size, delay, travel };
  return blobSample;
}

const spriteCache = new Map<string, HTMLCanvasElement>();

function getSprite(color: string, whiteCore: boolean) {
  const key = `${color}:${whiteCore ? 'hot' : 'tint'}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  if (whiteCore) {
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.18, withAlpha(color, 0.96));
    gradient.addColorStop(0.52, withAlpha(color, 0.44));
    gradient.addColorStop(1, withAlpha(color, 0));
  } else {
    gradient.addColorStop(0, withAlpha(color, 1));
    gradient.addColorStop(0.36, withAlpha(color, 0.82));
    gradient.addColorStop(1, withAlpha(color, 0));
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  spriteCache.set(key, canvas);
  return canvas;
}

/**
 * Canvas2D electric dissolve for the flat jelly icons. One burst at a time per
 * icon, at most two on screen, and the loop only exists while a burst is live.
 */
export function useJellyBurst({ canvasRef, hostRef, svgRef, palette, reduced }: JellyBurstOptions) {
  const rafRef = useRef(0);
  const runningRef = useRef(false);
  const slotRef = useRef(false);
  const lastFire = useRef(0);
  const buffersRef = useRef<{ px: Float32Array; py: Float32Array } | null>(null);

  const restore = useCallback(() => {
    const svg = svgRef.current;
    if (svg) svg.style.opacity = '';
    const host = hostRef.current;
    if (host) host.classList.remove('is-bursting');
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [canvasRef, hostRef, svgRef]);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    runningRef.current = false;
    if (slotRef.current) {
      activeBursts = Math.max(0, activeBursts - 1);
      slotRef.current = false;
    }
    restore();
  }, [restore]);

  useEffect(() => () => stop(), [stop]);

  useEffect(() => {
    if (reduced) stop();
  }, [reduced, stop]);

  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [stop]);

  const fire = useCallback(() => {
    if (reduced) return;

    const host = hostRef.current;
    const canvas = canvasRef.current;
    const svg = svgRef.current;
    if (!host || !canvas || !svg || !host.isConnected) return;

    const now = performance.now();
    if (now - lastFire.current < COOLDOWN) return;
    if (activeBursts >= MAX_ACTIVE) return;

    const rect = host.getBoundingClientRect();
    if (rect.width < 16 || rect.height < 16) return;

    if (runningRef.current) stop();
    if (activeBursts >= MAX_ACTIVE) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bleed = 0.08;
    const cssW = rect.width * (1 + bleed * 2);
    const cssH = rect.height * (1 + bleed * 2);
    const pixelW = Math.max(1, Math.round(cssW * dpr));
    const pixelH = Math.max(1, Math.round(cssH * dpr));

    if (canvas.width !== pixelW) canvas.width = pixelW;
    if (canvas.height !== pixelH) canvas.height = pixelH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // The 260-unit viewBox maps exactly onto the icon; the extra 8% canvas
    // around it is just landing room for particles that fly past the edge.
    const scale = (Math.min(rect.width, rect.height) * dpr) / 260;
    const offsetX = rect.width * bleed * dpr;
    const offsetY = rect.height * bleed * dpr;

    lastFire.current = now;
    activeBursts += 1;
    slotRef.current = true;
    runningRef.current = true;

    const sample = getBlobSample();
    const count = Math.max(140, Math.min(MAX_PARTICLES, Math.round(rect.width * 0.95)));
    const hotSprite = getSprite(palette.main, true);
    const lightSprite = getSprite(palette.light, false);
    const darkSprite = getSprite(palette.dark, false);
    const halo = withAlpha(palette.main, 0.78);
    const core = 'rgba(255, 255, 255, 0.96)';

    if (!buffersRef.current) {
      buffersRef.current = { px: new Float32Array(MAX_PARTICLES), py: new Float32Array(MAX_PARTICLES) };
    }
    const { px, py } = buffersRef.current;

    host.classList.add('is-bursting');
    const start = performance.now();
    let frameCount = 0;

    const tick = (frameNow: number) => {
      if (!runningRef.current) return;
      if (document.hidden) {
        stop();
        return;
      }

      // Cheap off-screen guard: one layout read every ~16 frames, not per frame.
      if ((frameCount++ & 15) === 0) {
        const box = host.getBoundingClientRect();
        if (
          box.bottom < -40 ||
          box.top > window.innerHeight + 40 ||
          box.right < -40 ||
          box.left > window.innerWidth + 40
        ) {
          stop();
          return;
        }
      }

      const elapsed = frameNow - start;
      const t = Math.min(elapsed / DURATION, 1);
      const outT = Math.min(elapsed / 300, 1);
      const inT = elapsed < 360 ? 0 : Math.min((elapsed - 360) / 520, 1);
      const inn = easeInOutCubic(inT);
      const arc = Math.max(0, Math.sin(Math.PI * Math.min(1, elapsed / 780))) * (1 - inT * 0.85);

      const baseOpacity =
        elapsed < 100 ? 1 - elapsed / 100 : elapsed > 540 ? Math.min(1, (elapsed - 540) / 320) : 0;
      svg.style.opacity = baseOpacity.toFixed(3);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      ctx.globalCompositeOperation = 'source-over';

      for (let i = 0; i < count; i++) {
        const delay = sample.delay[i];
        const d = easeOutCubic(Math.min(1, Math.max(0, (outT - delay * 0.34) / (1 - delay * 0.34))));
        const amount = d * (1 - inn);
        const seed = sample.seed[i];

        const wobX = Math.sin(frameNow * 0.0032 + seed * 23) * 3.4 * amount;
        const wobY = Math.cos(frameNow * 0.0026 + seed * 17) * 2.8 * amount;
        const x = sample.homeX[i] + sample.dirX[i] * sample.travel[i] * amount + wobX;
        const y = sample.homeY[i] + sample.dirY[i] * sample.travel[i] * amount + 16 * amount * amount + wobY;

        px[i] = x;
        py[i] = y;

        const radius = sample.size[i] * (0.85 + 0.55 * (1 - amount));
        const alpha = (1 - smoothstep(0.72, 1, t)) * (0.55 + 0.45 * seed);
        const sprite = i % 6 === 0 ? darkSprite : i % 4 === 0 ? lightSprite : hotSprite;

        // soft halo pass, then the hot core: reads as glowing grit on light panels
        const haloRadius = radius * 2.3;
        ctx.globalAlpha = alpha * 0.32;
        ctx.drawImage(hotSprite, x - haloRadius, y - haloRadius, haloRadius * 2, haloRadius * 2);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
      }
      ctx.globalAlpha = 1;

      if (arc > 0.04) {
        const tickSeed = Math.floor(frameNow / 58) * 19;
        const bolts = 3 + Math.round(arc * 4);
        ctx.globalAlpha = Math.min(1, arc * 0.92);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        for (let b = 0; b < bolts; b++) {
          const seed = tickSeed + b * 37;
          const i = Math.floor(rand(seed) * count);
          const j = Math.floor(rand(seed + 1) * count);
          const x1 = px[i];
          const y1 = py[i];
          const x2 = px[j];
          const y2 = py[j];
          const dx = x2 - x1;
          const dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const steps = 4 + Math.floor(rand(seed + 2) * 3);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          for (let s = 1; s <= steps; s++) {
            const f = s / steps;
            const off = (rand(seed + s * 7) - 0.5) * 13 * Math.sin(Math.PI * f);
            ctx.lineTo(x1 + dx * f + nx * off, y1 + dy * f + ny * off);
          }

          ctx.strokeStyle = halo;
          ctx.lineWidth = 3.1;
          ctx.stroke();
          ctx.strokeStyle = core;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      if (t >= 1) {
        stop();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [canvasRef, hostRef, palette, reduced, stop, svgRef]);

  return fire;
}
