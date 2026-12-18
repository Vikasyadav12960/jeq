import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';

export interface JellySceneProps {
  color: string;
  colorDark: string;
  colorLight: string;
  roleKey: string;
  onFailure?: () => void;
}

const EYE_X = 0.335;
const EYE_Y = 0.12;
const EYE_Z = 0.825;

/* ---------- electric dissolve ---------- */

const PARTICLE_COUNT = 2600;
const ARC_COUNT = 12;
const ARC_POINTS = 7;
const ARC_SEGMENTS = ARC_POINTS - 1;
const ARC_VERTEX_COUNT = ARC_COUNT * ARC_SEGMENTS * 2;

const BURST_OUT = 0.34;
const BURST_HOLD = 0.43;
const BURST_TOTAL = 1.02;

const CURL_OFFSET = new THREE.Vector3(0.02, 0.96, 0);

function makeBodyGeometry() {
  const geo = new THREE.SphereGeometry(1, 88, 64);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Pear-ish gumdrop: a little narrower at the crown, fuller at the base.
    const taper = 1 - 0.12 * v.y - 0.08 * v.y * v.y;
    const angle = Math.atan2(v.z, v.x);
    const lobes = 1 + 0.018 * Math.cos(angle * 3 + v.y * 1.4) * (1 - 0.35 * v.y);
    pos.setXYZ(i, v.x * taper * 1.05 * lobes, v.y * 1.04, v.z * taper * 0.92 * lobes);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function makeCurlGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.01, 0.27, 0.02),
    new THREE.Vector3(0.11, 0.48, 0.035),
    new THREE.Vector3(0.3, 0.45, 0.05),
    new THREE.Vector3(0.41, 0.27, 0.055),
  ]);
  return new THREE.TubeGeometry(curve, 32, 0.097, 14, false);
}

const DROPS = [
  { base: [1.44, 0.58, 0.25], r: 0.105, speed: 0.9, phase: 0.2, amp: 0.09 },
  { base: [-1.45, 0.3, 0.1], r: 0.076, speed: 1.15, phase: 1.7, amp: 0.1 },
  { base: [1.22, -0.74, 0.34], r: 0.068, speed: 0.8, phase: 3.1, amp: 0.075 },
  { base: [-1.2, -0.62, 0.2], r: 0.054, speed: 1.25, phase: 4.1, amp: 0.07 },
] as const;

const PARTICLE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uDisperse;
  uniform float uReform;
  uniform float uDpr;

  attribute vec3 aDir;
  attribute float aSeed;
  attribute float aDelay;
  attribute float aSize;

  varying float vSeed;
  varying float vFade;

  float easeOutCubic(float x) {
    return 1.0 - pow(1.0 - x, 3.0);
  }

  float easeInOutCubic(float x) {
    return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) * 0.5;
  }

  void main() {
    float d = clamp((uDisperse - aDelay) / max(0.0001, 1.0 - aDelay), 0.0, 1.0);
    d = easeOutCubic(d);
    float r = easeInOutCubic(clamp(uReform, 0.0, 1.0));
    float amount = d * (1.0 - r);
    float seed = aSeed;

    vec3 pos = position + aDir * (0.55 + seed * 1.02) * amount;
    pos.y -= (0.28 + seed * 0.6) * amount * amount;

    float turb = (0.06 + seed * 0.15) * amount;
    pos.x += sin(uTime * (3.1 + seed * 4.2) + seed * 24.0) * turb;
    pos.y += cos(uTime * (2.7 + seed * 3.4) + seed * 17.0) * turb * 0.85;
    pos.z += sin(uTime * (2.1 + seed * 3.0) + seed * 39.0) * turb;

    vSeed = seed;
    vFade = smoothstep(0.0, 0.1, uDisperse) * (1.0 - smoothstep(0.78, 1.0, uReform));
    vFade *= 0.35 + 0.65 * smoothstep(0.0, 0.18, amount);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uDpr * (6.2 / max(0.05, -mv.z)) * (0.72 + 0.62 * amount);
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  uniform vec3 uMain;
  uniform vec3 uLight;
  uniform vec3 uDark;
  uniform float uOpacity;

  varying float vSeed;
  varying float vFade;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float glow = pow(smoothstep(0.5, 0.0, d), 1.55);
    float core = smoothstep(0.23, 0.0, d);

    vec3 col = mix(uMain, uLight, smoothstep(0.05, 0.9, vSeed));
    col = mix(col, uDark, smoothstep(0.82, 1.0, vSeed) * 0.45);
    col = mix(col, vec3(1.0, 0.98, 0.93), core * 0.78);

    gl_FragColor = vec4(col, glow * vFade * uOpacity);
  }
`;

interface ParticleBuffers {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uDisperse: { value: number };
    uReform: { value: number };
    uDpr: { value: number };
    uOpacity: { value: number };
    uMain: { value: THREE.Color };
    uLight: { value: THREE.Color };
    uDark: { value: THREE.Color };
  };
}

function makeParticleBuffers(bodyGeo: THREE.BufferGeometry, curlGeo: THREE.BufferGeometry): ParticleBuffers {
  const bodyPos = bodyGeo.attributes.position;
  const curlPos = curlGeo.attributes.position;

  const homes = new Float32Array(PARTICLE_COUNT * 3);
  const dirs = new Float32Array(PARTICLE_COUNT * 3);
  const seeds = new Float32Array(PARTICLE_COUNT);
  const delays = new Float32Array(PARTICLE_COUNT);
  const sizes = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const fromCurl = i % 9 === 0;
    const source = fromCurl ? curlPos : bodyPos;
    const index = Math.floor(Math.random() * source.count);

    const x = source.getX(index) + (fromCurl ? CURL_OFFSET.x : 0);
    const y = source.getY(index) + (fromCurl ? CURL_OFFSET.y : 0);
    const z = source.getZ(index) + (fromCurl ? CURL_OFFSET.z : 0);

    homes[i * 3] = x;
    homes[i * 3 + 1] = y;
    homes[i * 3 + 2] = z;

    // Outward from the middle of the body, with a sideways kick so the shell
    // breaks apart instead of inflating like a balloon.
    const len = Math.max(0.001, Math.hypot(x, y, z));
    let dx = x / len + (Math.random() - 0.5) * 0.9;
    let dy = y / len + (Math.random() - 0.5) * 0.9;
    let dz = z / len + (Math.random() - 0.5) * 0.9;
    const dLen = Math.max(0.001, Math.hypot(dx, dy, dz));
    dx /= dLen;
    dy /= dLen;
    dz /= dLen;

    dirs[i * 3] = dx;
    dirs[i * 3 + 1] = dy;
    dirs[i * 3 + 2] = dz;

    seeds[i] = Math.random();
    delays[i] = Math.random() * 0.34;
    sizes[i] = 2.1 + Math.random() * 3.2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(homes, 3));
  geometry.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aDelay', new THREE.BufferAttribute(delays, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.computeBoundingSphere();

  const uniforms = {
    uTime: { value: 0 },
    uDisperse: { value: 0 },
    uReform: { value: 0 },
    uDpr: { value: 1 },
    uOpacity: { value: 1 },
    uMain: { value: new THREE.Color('#ffffff') },
    uLight: { value: new THREE.Color('#ffffff') },
    uDark: { value: new THREE.Color('#ffffff') },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });

  return { geometry, material, uniforms };
}

function makeArcGeometry() {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(ARC_VERTEX_COUNT * 3);
  const colors = new Float32Array(ARC_VERTEX_COUNT * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setDrawRange(0, 0);
  return { geometry, positions, colors };
}

function JellyCharacter({ color, colorDark, colorLight, roleKey }: Omit<JellySceneProps, 'onFailure'>) {
  const rig = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const face = useRef<THREE.Group>(null);
  const curl = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Group>(null);
  const eyeR = useRef<THREE.Group>(null);
  const pupilL = useRef<THREE.Group>(null);
  const pupilR = useRef<THREE.Group>(null);
  const drops = useRef<(THREE.Mesh | null)[]>([]);
  const rim = useRef<THREE.DirectionalLight>(null);

  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointer = useRef({ x: 0, y: 0 });
  const pop = useRef(0);
  const mounted = useRef(false);
  const blink = useRef({ next: 2.1, start: -1, double: false, amount: 0 });

  const burst = useRef({ pending: true, readyAt: 0.35, start: -1, arcClock: 0 });
  const arcStrength = useRef(0);

  const bodyGeo = useMemo(makeBodyGeometry, []);
  const curlGeo = useMemo(makeCurlGeometry, []);
  const blobGeo = useMemo(() => new THREE.SphereGeometry(1, 28, 20), []);

  const particles = useMemo(() => makeParticleBuffers(bodyGeo, curlGeo), [bodyGeo, curlGeo]);
  const arcs = useMemo(makeArcGeometry, []);

  const arcMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const arcScratch = useMemo(
    () => ({
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      points: Array.from({ length: ARC_POINTS }, () => new THREE.Vector3()),
      white: new THREE.Color('#fffdf5'),
      light: new THREE.Color('#ffffff'),
      main: new THREE.Color('#ffffff'),
    }),
    [],
  );

  const bodyMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(color),
        roughness: 0.14,
        metalness: 0,
        transmission: 0.3,
        thickness: 1.35,
        ior: 1.36,
        attenuationColor: new THREE.Color(colorDark),
        attenuationDistance: 2.2,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        sheen: 0.5,
        sheenColor: new THREE.Color(colorLight),
        sheenRoughness: 0.45,
        envMapIntensity: 1.15,
        transparent: true,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const scleraMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#fffaf0',
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.1,
        transparent: true,
      }),
    [],
  );

  const pupilMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#1c0f0c',
        roughness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.5,
        transparent: true,
      }),
    [],
  );

  const highlightMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true }),
    [],
  );

  const mouthMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#36171d',
        roughness: 0.24,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
        transparent: true,
      }),
    [],
  );

  const cheekMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ff7f9a',
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  const dropletMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(color),
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.25,
        transparent: true,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const mouthGeo = useMemo(() => new THREE.TorusGeometry(0.108, 0.027, 14, 32, Math.PI), []);

  const current = useRef(new THREE.Color(color));
  const target = useRef(new THREE.Color(color));
  const currentDark = useRef(new THREE.Color(colorDark));
  const targetDark = useRef(new THREE.Color(colorDark));
  const currentLight = useRef(new THREE.Color(colorLight));
  const targetLight = useRef(new THREE.Color(colorLight));

  useEffect(() => {
    target.current.set(color);
    targetDark.current.set(colorDark);
    targetLight.current.set(colorLight);

    if (mounted.current) pop.current = 1.15;
    burst.current.pending = true;
    burst.current.readyAt = mounted.current ? -1 : 0.35;
    mounted.current = true;
  }, [color, colorDark, colorLight, roleKey]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointerTarget.current.x = THREE.MathUtils.clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
      pointerTarget.current.y = THREE.MathUtils.clamp((event.clientY / window.innerHeight) * 2 - 1, -1, 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useEffect(
    () => () => {
      bodyGeo.dispose();
      curlGeo.dispose();
      blobGeo.dispose();
      mouthGeo.dispose();
      particles.geometry.dispose();
      particles.material.dispose();
      arcs.geometry.dispose();
      arcMaterial.dispose();
      bodyMat.dispose();
      scleraMat.dispose();
      pupilMat.dispose();
      highlightMat.dispose();
      mouthMat.dispose();
      cheekMat.dispose();
      dropletMat.dispose();
    },
    [
      bodyGeo,
      curlGeo,
      blobGeo,
      mouthGeo,
      particles,
      arcs,
      arcMaterial,
      bodyMat,
      scleraMat,
      pupilMat,
      highlightMat,
      mouthMat,
      cheekMat,
      dropletMat,
    ],
  );

  const refreshArcs = (t: number) => {
    const { positions, colors } = arcs;
    const { a, b, points, white, light, main } = arcScratch;

    white.setRGB(1, 0.98, 0.9);
    light.copy(currentLight.current).lerp(white, 0.32);
    main.copy(current.current);

    let v = 0;

    for (let i = 0; i < ARC_COUNT; i++) {
      const thetaA = Math.random() * Math.PI * 2;
      const phiA = Math.acos(2 * Math.random() - 1);
      const radiusA = 1.0 + Math.random() * 0.62;
      a.set(
        Math.sin(phiA) * Math.cos(thetaA),
        Math.cos(phiA) * 0.88,
        Math.sin(phiA) * Math.sin(thetaA),
      ).multiplyScalar(radiusA);

      const thetaB = Math.random() * Math.PI * 2;
      const phiB = Math.acos(2 * Math.random() - 1);
      const radiusB = 1.0 + Math.random() * 0.66;
      b.set(
        Math.sin(phiB) * Math.cos(thetaB),
        Math.cos(phiB) * 0.88,
        Math.sin(phiB) * Math.sin(thetaB),
      ).multiplyScalar(radiusB);

      for (let p = 0; p < ARC_POINTS; p++) {
        const f = p / ARC_SEGMENTS;
        const point = points[p];
        point.lerpVectors(a, b, f);
        const jag = Math.sin(Math.PI * f);
        point.x += (Math.random() - 0.5) * 0.24 * jag;
        point.y += (Math.random() - 0.5) * 0.24 * jag;
        point.z += (Math.random() - 0.5) * 0.2 * jag;
      }

      for (let s = 0; s < ARC_SEGMENTS; s++) {
        const p0 = points[s];
        const p1 = points[s + 1];
        const edge = s === 0 || s === ARC_SEGMENTS - 1;
        const c = edge ? white : s % 2 === 0 ? light : main;

        positions[v * 3] = p0.x;
        positions[v * 3 + 1] = p0.y;
        positions[v * 3 + 2] = p0.z;
        colors[v * 3] = c.r;
        colors[v * 3 + 1] = c.g;
        colors[v * 3 + 2] = c.b;
        v += 1;

        positions[v * 3] = p1.x;
        positions[v * 3 + 1] = p1.y;
        positions[v * 3 + 2] = p1.z;
        colors[v * 3] = c.r;
        colors[v * 3 + 1] = c.g;
        colors[v * 3 + 2] = c.b;
        v += 1;
      }
    }

    arcs.geometry.setDrawRange(0, v);
    (arcs.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (arcs.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    // Keep the flicker on a slow clock so the bolts read as arcs, not noise.
    arcStrength.current = Math.min(1, 0.55 + Math.random() * 0.45);
    burst.current.arcClock = t;
  };

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 6.5);

    pointer.current.x += (pointerTarget.current.x - pointer.current.x) * k;
    pointer.current.y += (pointerTarget.current.y - pointer.current.y) * k;
    const px = pointer.current.x;
    const py = pointer.current.y;

    // ---------- dissolve timeline ----------
    const b = burst.current;
    if (b.pending && (b.readyAt < 0 || t >= b.readyAt)) {
      b.pending = false;
      b.start = t;
      b.arcClock = 0;
      arcStrength.current = 1;
      refreshArcs(t);
    }

    let disperse = 0;
    let reform = 0;
    let arcPower = 0;
    if (b.start >= 0) {
      const e = t - b.start;
      if (e < BURST_OUT) {
        disperse = e / BURST_OUT;
      } else if (e < BURST_HOLD) {
        disperse = 1;
      } else if (e < BURST_TOTAL) {
        disperse = 1;
        reform = (e - BURST_HOLD) / (BURST_TOTAL - BURST_HOLD);
      } else {
        b.start = -1;
      }

      if (b.start >= 0) {
        arcPower = Math.max(0, Math.sin(Math.PI * Math.min(1, e / (BURST_TOTAL * 0.82))));
        arcPower *= 1 - THREE.MathUtils.smoothstep(reform, 0.45, 1);
        if (arcPower > 0.04 && t - b.arcClock > 0.055) refreshArcs(t);
      }
    }

    const dissolve = THREE.MathUtils.smoothstep(disperse, 0, 1) * (1 - THREE.MathUtils.smoothstep(reform, 0.1, 1));
    const bodyFade = 1 - 0.84 * dissolve;

    // colour transition between roles — faster while the jelly is in pieces
    const ck = 1 - Math.exp(-dt * (b.start >= 0 ? 8.5 : 5.2));
    current.current.lerp(target.current, ck);
    currentDark.current.lerp(targetDark.current, ck);
    currentLight.current.lerp(targetLight.current, ck);
    bodyMat.color.copy(current.current);
    bodyMat.attenuationColor.copy(current.current).lerp(currentDark.current, 0.6);
    bodyMat.sheenColor.copy(current.current).lerp(currentLight.current, 0.82);
    bodyMat.opacity = bodyFade;
    bodyMat.depthWrite = bodyFade > 0.58;
    bodyMat.emissive.copy(currentLight.current);
    bodyMat.emissiveIntensity = arcPower * 0.55;
    dropletMat.color.copy(current.current);
    dropletMat.opacity = bodyFade;

    const faceFade = bodyFade * bodyFade;
    scleraMat.opacity = faceFade;
    pupilMat.opacity = faceFade;
    highlightMat.opacity = faceFade;
    mouthMat.opacity = faceFade;
    cheekMat.opacity = 0.26 * faceFade;

    // ---------- particles ----------
    particles.uniforms.uTime.value = t;
    particles.uniforms.uDisperse.value = disperse;
    particles.uniforms.uReform.value = reform;
    particles.uniforms.uDpr.value = state.viewport.dpr;
    particles.uniforms.uMain.value.copy(current.current);
    particles.uniforms.uLight.value.copy(currentLight.current);
    particles.uniforms.uDark.value.copy(currentDark.current);

    // ---------- arcs ----------
    arcMaterial.opacity = arcPower * arcStrength.current;
    if (arcPower <= 0.01) arcs.geometry.setDrawRange(0, 0);

    // springy pop when the role changes
    pop.current = Math.max(0, pop.current - dt * 2.1);
    const p = pop.current;
    const popWave = Math.sin(p * Math.PI * 3.2) * p * 0.085;

    // idle breathing + squish
    const breath = Math.sin(t * 1.85);
    const wobble = Math.sin(t * 1.2 + 0.4);
    const shrink = 1 - 0.075 * dissolve;
    const sx = (1 + breath * 0.022 + wobble * 0.012 + popWave) * shrink;
    const sy = (1 - breath * 0.03 - wobble * 0.01 - popWave * 1.35) * (1 - 0.13 * dissolve);
    const sz = (1 + breath * 0.018 + wobble * 0.008 + popWave) * shrink;

    if (rig.current) {
      rig.current.position.y = -0.2 + Math.sin(t * 1.35) * 0.045;
      rig.current.rotation.y = px * 0.2 + Math.sin(t * 0.42) * 0.035;
      rig.current.rotation.x = -py * 0.11 + Math.sin(t * 0.68) * 0.02;
      rig.current.rotation.z = -px * 0.035 + Math.sin(t * 0.86) * 0.022;
    }
    if (inner.current) inner.current.scale.set(sx, sy, sz);
    if (curl.current) {
      curl.current.rotation.z = Math.sin(t * 1.5) * 0.07 + px * 0.09 - popWave * 0.6;
      curl.current.rotation.x = Math.sin(t * 1.1) * 0.04 - py * 0.05;
    }
    if (face.current) {
      face.current.rotation.y = px * 0.2 + Math.sin(t * 0.5) * 0.02;
      face.current.rotation.x = -py * 0.11;
    }

    // blink
    const bl = blink.current;
    if (bl.start < 0 && t > bl.next) {
      bl.start = t;
      bl.next = t + 2.1 + Math.random() * 3.1;
      bl.double = Math.random() < 0.24;
    }
    let blinkAmount = 0;
    if (bl.start >= 0) {
      const e = t - bl.start;
      const dur = 0.15;
      if (e < dur) blinkAmount = Math.sin((e / dur) * Math.PI);
      else if (bl.double && e < dur * 2.5) {
        blinkAmount = Math.max(0, Math.sin(Math.max(0, (e - dur * 1.35) / dur) * Math.PI));
      } else {
        bl.start = -1;
      }
    }
    bl.amount = blinkAmount;
    const eyeScaleY = 1 - blinkAmount * 0.93;
    if (eyeL.current) eyeL.current.scale.y = eyeScaleY;
    if (eyeR.current) eyeR.current.scale.y = eyeScaleY;

    // pupils follow the pointer
    const lookX = THREE.MathUtils.clamp(px * 0.06 + Math.sin(t * 0.55) * 0.007, -0.075, 0.075);
    const lookY = THREE.MathUtils.clamp(-py * 0.045 + Math.cos(t * 0.47) * 0.005, -0.055, 0.055);
    for (const pupil of [pupilL.current, pupilR.current]) {
      if (!pupil) continue;
      pupil.position.x += (lookX - pupil.position.x) * k;
      pupil.position.y += (lookY - pupil.position.y) * k;
    }

    // floating droplets
    drops.current.forEach((mesh, i) => {
      if (!mesh) return;
      const d = DROPS[i];
      mesh.position.set(
        d.base[0] + Math.sin(t * d.speed + d.phase) * d.amp,
        d.base[1] + Math.cos(t * d.speed * 0.85 + d.phase) * d.amp * 1.15,
        d.base[2] + Math.sin(t * d.speed * 0.5 + d.phase) * 0.08,
      );
      const s = d.r * (1 + Math.sin(t * d.speed * 1.6 + d.phase) * 0.06);
      mesh.scale.set(s * 0.94, s * 1.08, s * 0.94);
    });

    if (rim.current) rim.current.color.copy(currentLight.current);
  });

  return (
    <>
      <ambientLight intensity={0.42} />
      <directionalLight position={[3.5, 5, 6]} intensity={2.3} color="#fff6e8" />
      <directionalLight ref={rim} position={[-4, 1.5, -3]} intensity={2.2} color={colorLight} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={5} color="#fff7e8" position={[0, 4, 3]} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={4} color="#ffe2c6" position={[-5, 1, 2]} scale={[2.4, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={3.5} color="#ffffff" position={[5, -0.5, 2]} scale={[2.2, 4.5, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={2.5} color="#ffd5bd" position={[0, -4, -2]} scale={4} />
      </Environment>

      <group ref={rig} position={[0, -0.2, 0]}>
        <group ref={inner}>
          {/* body */}
          <mesh geometry={bodyGeo} material={bodyMat} />

          {/* signature curl */}
          <group ref={curl} position={[0.02, 0.96, 0]}>
            <mesh geometry={curlGeo} material={bodyMat} />
            <mesh geometry={blobGeo} material={bodyMat} position={[0.41, 0.27, 0.055]} scale={0.108} />
          </group>

          {/* cheeks */}
          <mesh geometry={blobGeo} material={cheekMat} position={[-0.58, -0.06, 0.745]} rotation={[0, -0.58, 0]} scale={[0.135, 0.086, 0.026]} />
          <mesh geometry={blobGeo} material={cheekMat} position={[0.58, -0.06, 0.745]} rotation={[0, 0.58, 0]} scale={[0.135, 0.086, 0.026]} />

          {/* googly eyes */}
          <group ref={face} position={[0, EYE_Y, EYE_Z]}>
            <group ref={eyeL} position={[-EYE_X, 0, 0]} rotation={[0, -0.22, 0]}>
              <mesh geometry={blobGeo} material={scleraMat} scale={[0.205, 0.272, 0.115]} />
              <group ref={pupilL} position={[0, 0, 0.098]}>
                <mesh geometry={blobGeo} material={pupilMat} scale={[0.108, 0.138, 0.056]} />
                <mesh geometry={blobGeo} material={highlightMat} position={[-0.036, 0.048, 0.044]} scale={0.03} />
                <mesh geometry={blobGeo} material={highlightMat} position={[0.031, -0.044, 0.044]} scale={0.0135} />
              </group>
            </group>
            <group ref={eyeR} position={[EYE_X, 0, 0]} rotation={[0, 0.22, 0]}>
              <mesh geometry={blobGeo} material={scleraMat} scale={[0.205, 0.272, 0.115]} />
              <group ref={pupilR} position={[0, 0, 0.098]}>
                <mesh geometry={blobGeo} material={pupilMat} scale={[0.108, 0.138, 0.056]} />
                <mesh geometry={blobGeo} material={highlightMat} position={[-0.036, 0.048, 0.044]} scale={0.03} />
                <mesh geometry={blobGeo} material={highlightMat} position={[0.031, -0.044, 0.044]} scale={0.0135} />
              </group>
            </group>
          </group>

          {/* smile */}
          <mesh geometry={mouthGeo} material={mouthMat} position={[0, -0.235, 0.9]} rotation={[0.04, 0, Math.PI]} />

          {/* electric shards + arcs */}
          <points geometry={particles.geometry} material={particles.material} frustumCulled={false} renderOrder={2} />
          <lineSegments geometry={arcs.geometry} material={arcMaterial} frustumCulled={false} renderOrder={3} />
        </group>

        {/* floating jelly droplets */}
        <group>
          {DROPS.map((d, i) => (
            <mesh
              key={i}
              ref={(el) => {
                drops.current[i] = el;
              }}
              geometry={blobGeo}
              material={dropletMat}
              position={[d.base[0], d.base[1], d.base[2]]}
              scale={d.r}
            />
          ))}
        </group>
      </group>
    </>
  );
}

export default function JellyScene({ color, colorDark, colorLight, roleKey, onFailure }: JellySceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.02, 6.4], fov: 30, near: 0.1, far: 40 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', background: 'transparent' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.06;
        gl.domElement.addEventListener('webglcontextlost', (event) => {
          event.preventDefault();
          onFailure?.();
        });
      }}
    >
      <JellyCharacter color={color} colorDark={colorDark} colorLight={colorLight} roleKey={roleKey} />
    </Canvas>
  );
}
