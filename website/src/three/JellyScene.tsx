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

  const bodyGeo = useMemo(makeBodyGeometry, []);
  const curlGeo = useMemo(makeCurlGeometry, []);
  const blobGeo = useMemo(() => new THREE.SphereGeometry(1, 28, 20), []);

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
      }),
    [],
  );

  const highlightMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    [],
  );

  const mouthMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#36171d',
        roughness: 0.24,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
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
      bodyMat.dispose();
      scleraMat.dispose();
      pupilMat.dispose();
      highlightMat.dispose();
      mouthMat.dispose();
      cheekMat.dispose();
      dropletMat.dispose();
    },
    [bodyGeo, curlGeo, blobGeo, mouthGeo, bodyMat, scleraMat, pupilMat, highlightMat, mouthMat, cheekMat, dropletMat],
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 6.5);

    pointer.current.x += (pointerTarget.current.x - pointer.current.x) * k;
    pointer.current.y += (pointerTarget.current.y - pointer.current.y) * k;
    const px = pointer.current.x;
    const py = pointer.current.y;

    // colour transition between roles
    const ck = 1 - Math.exp(-dt * 5.2);
    current.current.lerp(target.current, ck);
    currentDark.current.lerp(targetDark.current, ck);
    currentLight.current.lerp(targetLight.current, ck);
    bodyMat.color.copy(current.current);
    bodyMat.attenuationColor.copy(current.current).lerp(currentDark.current, 0.6);
    bodyMat.sheenColor.copy(current.current).lerp(currentLight.current, 0.82);
    dropletMat.color.copy(current.current);

    // springy pop when the role changes
    pop.current = Math.max(0, pop.current - dt * 2.1);
    const p = pop.current;
    const popWave = Math.sin(p * Math.PI * 3.2) * p * 0.085;

    // idle breathing + squish
    const breath = Math.sin(t * 1.85);
    const wobble = Math.sin(t * 1.2 + 0.4);
    const sx = 1 + breath * 0.022 + wobble * 0.012 + popWave;
    const sy = 1 - breath * 0.03 - wobble * 0.01 - popWave * 1.35;
    const sz = 1 + breath * 0.018 + wobble * 0.008 + popWave;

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
    const b = blink.current;
    if (b.start < 0 && t > b.next) {
      b.start = t;
      b.next = t + 2.1 + Math.random() * 3.1;
      b.double = Math.random() < 0.24;
    }
    let blinkAmount = 0;
    if (b.start >= 0) {
      const e = t - b.start;
      const dur = 0.15;
      if (e < dur) blinkAmount = Math.sin((e / dur) * Math.PI);
      else if (b.double && e < dur * 2.5) {
        blinkAmount = Math.max(0, Math.sin(Math.max(0, (e - dur * 1.35) / dur) * Math.PI));
      } else {
        b.start = -1;
      }
    }
    b.amount = blinkAmount;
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
