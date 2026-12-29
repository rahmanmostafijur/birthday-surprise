'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  ShaderMaterial,
} from 'three';
import { GoldenKeyModel, KEY_GEMS, createKeyMaterial } from '@/components/objects/GoldenKey';
import { HeartDoor, KEYHOLE } from '@/components/objects/HeartDoor';
import { GrandPortrait } from '@/components/objects/GrandPortrait';
import { SecretGift } from '@/components/objects/SecretGift';
import { CandleGroup, type CandleSpec } from '@/components/objects/Candle';
import { RoseCluster } from '@/components/objects/RoseCluster';
import { materials } from '@/components/objects/materials';
import { Column, Floor } from '@/components/atmosphere/Ground';
import { Drapes } from '@/components/scenes/FinaleScene';
import { birthdayConfig } from '@/config/birthday';
import { createRoseGeometry } from '@/lib/geometry/flora';
import { heartOutline } from '@/lib/geometry/heart';
import { getGlowTexture } from '@/lib/textures';
import { KEY_IDS } from '@/lib/keys';
import { SECRET_LAYOUT, SECRET_ORIGIN } from '@/lib/secretWorld';
import { bell, easeInCubic, easeInOutCubic, lerp, range, smoothstep } from '@/lib/timeline';
import { FLOOR_Y } from '@/lib/world';
import { experience } from '@/lib/store';

/* ───────────── The five keys becoming one ───────────── */

/** Keyhole position relative to the key-gathering point. */
const KEYHOLE_LOCAL: [number, number, number] = [
  SECRET_LAYOUT.door[0] + KEYHOLE[0] - SECRET_LAYOUT.keys[0],
  SECRET_LAYOUT.door[1] + KEYHOLE[1] - SECRET_LAYOUT.keys[1],
  SECRET_LAYOUT.door[2] + KEYHOLE[2] - SECRET_LAYOUT.keys[2],
];
/** Distance from a key's origin to the tip of its shaft, in model units. */
const SHAFT_TIP = 0.67;

function KeyMerge() {
  const small = useRef<(Group | null)[]>([]);
  const big = useRef<Group>(null);
  const flash = useRef<Mesh>(null);

  const res = useMemo(() => ({
    small: KEY_IDS.map(() => createKeyMaterial()),
    big: createKeyMaterial(),
    flash: new MeshBasicMaterial({
      map: getGlowTexture(), color: '#fff0cf', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    }),
  }), []);

  useEffect(() => () => {
    res.small.forEach((m) => m.dispose());
    res.big.dispose();
    res.flash.dispose();
  }, [res]);

  useFrame((state) => {
    const s = experience.secret;
    const t = state.clock.elapsedTime;
    const radius = experience.isPortrait ? 0.85 : 1.35;
    const gather = easeInCubic(s.merge);

    small.current.forEach((g, i) => {
      if (!g) return;
      const appear = smoothstep(range(s.keys, i * 0.12, i * 0.12 + 0.45));
      const fade = 1 - smoothstep(range(s.merge, 0.82, 0.97));
      const angle = (i / KEY_IDS.length) * Math.PI * 2 + Math.PI / 2 + gather * 5 + t * 0.35 * (1 - s.merge);
      const r = radius * (1 - gather);
      // Flattened ring so the top key stays inside the opening camera's frame.
      g.position.set(Math.cos(angle) * r, Math.sin(angle) * r * 0.62, -gather * 0.3);
      g.rotation.set(0, t * 1.3 + i * 1.2, Math.sin(t + i) * 0.15);
      g.scale.setScalar(0.42 * appear * fade);
      g.visible = appear * fade > 0.001;
      res.small[i].emissiveIntensity = 0.5 + appear * 0.8 + s.merge * 1.5;
    });

    if (flash.current) {
      const f = bell(s.merge, 0.7, 0.92, 1) + bell(s.insert, 0.78, 0.9, 1) * 0.8;
      flash.current.visible = f > 0.001;
      res.flash.opacity = Math.min(1, f * 1.4);
      flash.current.scale.setScalar(0.6 + f * 3.2);
      flash.current.position.set(0, 0, 0.05);
      if (s.insert > 0.7) flash.current.position.set(KEYHOLE_LOCAL[0], KEYHOLE_LOCAL[1], KEYHOLE_LOCAL[2] + 0.1);
    }

    const k = big.current;
    if (!k) return;
    const appear = smoothstep(range(s.merge, 0.84, 1));
    const fly = easeInOutCubic(range(s.insert, 0, 0.6));
    const push = easeInOutCubic(range(s.insert, 0.6, 0.8));
    const twist = easeInOutCubic(range(s.insert, 0.8, 1));
    const gone = 1 - smoothstep(range(s.open, 0, 0.3));
    const tilt = fly * 0.95;
    const scale = lerp(0.8, 0.42, fly) * appear * gone;
    const dy = -Math.cos(tilt);
    const dz = -Math.sin(tilt);
    // Aim the shaft tip at the keyhole, then push it in.
    const reach = SHAFT_TIP * scale + 0.04;
    const tx = KEYHOLE_LOCAL[0];
    const ty = KEYHOLE_LOCAL[1] - dy * reach;
    const tz = KEYHOLE_LOCAL[2] - dz * reach;
    const sink = push * 0.42 * scale;
    k.position.set(lerp(0, tx, fly), lerp(Math.sin(t * 1.2) * 0.05, ty, fly) + dy * sink, lerp(0, tz, fly) + dz * sink);
    k.rotation.set(tilt, twist * Math.PI * 0.5 + (1 - fly) * Math.sin(t * 0.9) * 0.5, 0);
    k.scale.setScalar(scale);
    k.visible = scale > 0.001;
    res.big.emissiveIntensity = 0.8 + appear * 1.2 + twist * 2;
  });

  return (
    <group>
      {KEY_IDS.map((id, i) => (
        <group key={id} ref={(el) => { small.current[i] = el; }} visible={false}>
          <GoldenKeyModel material={res.small[i]} gem={KEY_GEMS[id]} />
        </group>
      ))}
      <group ref={big} visible={false}>
        <GoldenKeyModel material={res.big} />
      </group>
      <mesh ref={flash} material={res.flash} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}

/* ───────────── The room ───────────── */

const ARCH_ROSES = 44;

/** A heart-shaped arch of roses framing the photograph. */
function RoseHeartArch({ position }: { position: [number, number, number] }) {
  const red = useRef<InstancedMesh>(null);
  const pink = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => createRoseGeometry(experience.quality), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const pts = heartOutline(3.0, ARCH_ROSES);
    const d = new Object3D();
    let r = 0;
    let p = 0;
    pts.forEach((pt, i) => {
      const mesh = i % 3 === 1 ? pink.current : red.current;
      if (!mesh) return;
      d.position.set(pt.x, pt.y, Math.sin(i * 1.7) * 0.08);
      d.rotation.set(Math.PI / 2 + Math.sin(i * 2.3) * 0.25, Math.sin(i * 1.1) * 0.3, i * 0.9);
      d.scale.setScalar(0.42 + ((i * 7) % 5) * 0.035);
      d.updateMatrix();
      mesh.setMatrixAt(i % 3 === 1 ? p++ : r++, d.matrix);
    });
    [red.current, pink.current].forEach((m) => {
      if (m) m.instanceMatrix.needsUpdate = true;
    });
  }, []);

  const pinkCount = Math.floor((ARCH_ROSES + 1) / 3);
  return (
    <group position={position}>
      <instancedMesh ref={red} args={[geometry, materials.rosePetal(), ARCH_ROSES - pinkCount]} castShadow />
      <instancedMesh ref={pink} args={[geometry, materials.pinkRose(), pinkCount]} castShadow />
    </group>
  );
}

const coneVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;
const coneFragment = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    float rays = 0.6 + 0.4 * sin(vUv.x * 38.0 + uTime * 0.35) * sin(vUv.x * 13.0 - uTime * 0.22);
    float fade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
    // Thin out toward the silhouette, so the beam has no hard outline.
    fade *= smoothstep(0.0, 0.75, vFacing);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * rays * fade * uIntensity, fade * uIntensity * 0.35);
  }
`;

/** A soft volumetric beam falling on the photograph. */
function LightCone({ position }: { position: [number, number, number] }) {
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: coneVertex, fragmentShader: coneFragment,
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uIntensity.value = 0.15 + experience.secret.room * 0.6;
  });
  return (
    <mesh material={material} position={position}>
      <cylinderGeometry args={[0.35, 2.3, 8, 48, 1, true]} />
    </mesh>
  );
}

const ROOM_CANDLES: CandleSpec[] = [
  { position: [-2.2, FLOOR_Y, -2.7], height: 0.95, radius: 0.15, jar: true },
  { position: [2.2, FLOOR_Y, -2.7], height: 0.9, radius: 0.15, jar: true },
  { position: [-1.55, FLOOR_Y, -2.0], height: 0.5, radius: 0.11 },
  { position: [1.55, FLOOR_Y, -2.0], height: 0.55, radius: 0.11 },
  { position: [-1.0, FLOOR_Y, -2.45], height: 0.34, radius: 0.09 },
  { position: [1.0, FLOOR_Y, -2.45], height: 0.4, radius: 0.09 },
  { position: [-2.9, FLOOR_Y, -1.1], height: 0.65, radius: 0.12 },
  { position: [2.9, FLOOR_Y, -1.1], height: 0.6, radius: 0.12 },
  { position: [-3.5, FLOOR_Y, 1.2], height: 1.0, radius: 0.16, jar: true },
  { position: [3.5, FLOOR_Y, 1.2], height: 0.95, radius: 0.16, jar: true },
  { position: [-3.0, FLOOR_Y, 2.4], height: 0.48, radius: 0.11 },
  { position: [3.0, FLOOR_Y, 2.4], height: 0.44, radius: 0.11 },
];

/** Her portrait steps back into the shade as the gift photograph takes its place. */
const portraitGlow = (): number => experience.secret.room * (1 - experience.secret.photo);

function SecretRoom() {
  const photo = SECRET_LAYOUT.photo;
  const behindDoor = useRef<Group>(null);
  const portrait = useRef<Group>(null);

  // Keep the room out of sight through the heart-shaped doorway until the
  // leaves begin to swing. While the chapter is inactive the room stays
  // "visible" so the up-front shader precompile still covers it (the parent
  // SecretGroup hides everything once compiled).
  useFrame(() => {
    const g = behindDoor.current;
    if (!g) return;
    const { active, open, photo: gift } = experience.secret;
    g.visible = !active || open > 0.001;
    if (portrait.current) portrait.current.visible = !active || gift < 0.999;
  });

  return (
    <group>
      <Floor position={[0, FLOOR_Y, 0]} size={40} fadeEdge={false} />
      <group ref={behindDoor}>
        <Drapes position={[0, FLOOR_Y + 6, photo[2] - 2.6]} />
        <Drapes position={[-6.2, FLOOR_Y + 6, 0]} rotationY={Math.PI / 2} />
        <Drapes position={[6.2, FLOOR_Y + 6, 0]} rotationY={-Math.PI / 2} />
        <Column position={[-4.4, FLOOR_Y, -2.6]} />
        <Column position={[4.4, FLOOR_Y, -2.6]} />
        <Column position={[-4.6, FLOOR_Y, 4.2]} scale={0.95} />
        <Column position={[4.6, FLOOR_Y, 4.2]} scale={0.95} />

        <RoseHeartArch position={[photo[0], photo[1] + 0.15, photo[2] - 0.7]} />
        <group ref={portrait}>
          <GrandPortrait src={birthdayConfig.secret.photo} position={[photo[0], photo[1], photo[2]]} getGlow={portraitGlow} />
        </group>
        <SecretGift />
        <LightCone position={[photo[0], photo[1] + 2.6, photo[2] + 0.4]} />

        <RoseCluster position={[0, FLOOR_Y, photo[2] + 0.3]} count={22} radius={1.4} height={0.7} seed={71} />
        <RoseCluster position={[-3.6, FLOOR_Y, -2.4]} count={14} radius={1.0} height={0.5} seed={73} variant="pink" />
        <RoseCluster position={[3.6, FLOOR_Y, -2.4]} count={14} radius={1.0} height={0.5} seed={79} variant="pink" />
        <RoseCluster position={[-4.4, FLOOR_Y, 3.0]} count={12} radius={0.9} height={0.4} seed={83} />
        <RoseCluster position={[4.4, FLOOR_Y, 3.0]} count={12} radius={0.9} height={0.4} seed={89} />

        <CandleGroup candles={ROOM_CANDLES} />
      </group>
    </group>
  );
}

/** Chapter 6: the heart-shaped door and the room behind it. */
export function SecretScene() {
  return (
    <group position={[...SECRET_ORIGIN]}>
      <group position={[...SECRET_LAYOUT.door]}>
        <HeartDoor />
      </group>
      <group position={[...SECRET_LAYOUT.keys]}>
        <KeyMerge />
      </group>
      <SecretRoom />
    </group>
  );
}
