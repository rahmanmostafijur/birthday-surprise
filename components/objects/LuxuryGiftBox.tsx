'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Points,
  ShaderMaterial,
} from 'three';
import { BEATS, beat, easeInOutCubic } from '@/lib/timeline';
import { createBowGeometry } from '@/lib/geometry/bow';
import { experience } from '@/lib/store';
import { materials } from './materials';

const W = 1.1;
const H = 0.78;
const LID_W = 1.18;
const LID_H = 0.24;
const RIBBON = 0.17;

const shaftVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;
const shaftFragment = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vFacing;
  void main() {
    float rays = 0.55 + 0.45 * sin(vUv.x * 40.0 + uTime * 0.6) * sin(vUv.x * 17.0 - uTime * 0.4);
    float fade = pow(max(0.0, 1.0 - vUv.y), 1.6) * smoothstep(0.0, 0.08, vUv.y);
    // Thin out toward the silhouette, so the light has no hard outline.
    fade *= smoothstep(0.0, 0.75, vFacing);
    vec3 col = vec3(1.0, 0.78, 0.45) * rays * fade * uIntensity;
    gl_FragColor = vec4(col, fade * uIntensity * 0.55);
  }
`;
const riseVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute vec3 aSeed;
  varying float vAlpha;
  void main() {
    float life = fract(aSeed.x + uTime * (0.1 + aSeed.y * 0.12));
    vec3 p = position;
    p.y = life * 3.2;
    p.x += sin(uTime * 0.8 + aSeed.z * 6.28) * 0.15 * life;
    p.xz *= 1.0 + life * 0.9;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vAlpha = sin(life * 3.14159);
    gl_PointSize = (2.0 + aSeed.z * 4.0) * uPixelRatio * (6.0 / -mv.z);
  }
`;
const riseFragment = /* glsl */ `
  uniform float uIntensity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.5) * 2.0, a * a * vAlpha * uIntensity);
  }
`;

function riseGeometry(count: number): BufferGeometry {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * W * 0.8, 0, (Math.random() - 0.5) * W * 0.8], i * 3);
    seed.set([Math.random(), Math.random(), Math.random()], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new BufferAttribute(seed, 3));
  return g;
}

function Ribbons({ width, height, material }: { width: number; height: number; material: MeshPhysicalMaterial }) {
  return (
    <>
      <mesh material={material} position={[0, height / 2, 0]}>
        <boxGeometry args={[width + 0.012, height + 0.006, RIBBON]} />
      </mesh>
      <mesh material={material} position={[0, height / 2, 0]}>
        <boxGeometry args={[RIBBON, height + 0.006, width + 0.012]} />
      </mesh>
    </>
  );
}

function Bow({ geometry, material }: { geometry: BufferGeometry; material: MeshPhysicalMaterial }) {
  return (
    <group position={[0, LID_H + 0.02, 0]}>
      <mesh geometry={geometry} material={material} castShadow />
      <mesh material={material} position={[0, 0.06, 0]} scale={[1, 0.78, 0.9]} castShadow>
        <sphereGeometry args={[0.075, 20, 14]} />
      </mesh>
    </group>
  );
}

interface LuxuryGiftBoxProps {
  /** How far the lid is open and how much the ribbon glows, 0..1. By default they follow the finale. */
  getOpen?: () => number;
  getGlow?: () => number;
}

const finaleOpen = (): number => beat(experience.progress, BEATS.lidOpen);
const finaleGlow = (): number => beat(experience.progress, BEATS.ribbonGlow);

/** Velvet gift box whose lid lifts to release a stream of warm light. */
export function LuxuryGiftBox({ getOpen = finaleOpen, getGlow = finaleGlow }: LuxuryGiftBoxProps) {
  const lid = useRef<Group>(null);
  const shaft = useRef<Mesh>(null);
  const rise = useRef<Points>(null);
  const glowPlane = useRef<Mesh>(null);

  const res = useMemo(() => {
    // Champagne satin: a soft sheen across the weave rather than polished metal.
    const ribbon = new MeshPhysicalMaterial({
      color: '#f3cfa0', metalness: 0.45, roughness: 0.36, sheen: 1, sheenRoughness: 0.4,
      sheenColor: new Color('#fff0d8'), envMapIntensity: 1.5, emissive: new Color('#a8642c'), side: DoubleSide,
    });
    const bow = createBowGeometry();
    const shaftMat = new ShaderMaterial({
      vertexShader: shaftVertex, fragmentShader: shaftFragment,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 } },
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
    });
    const riseMat = new ShaderMaterial({
      vertexShader: riseVertex, fragmentShader: riseFragment,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 }, uPixelRatio: { value: 1 } },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    });
    const riseGeo = riseGeometry(experience.quality === 'high' ? 380 : 160);
    const inner = new MeshPhysicalMaterial({ color: '#ffd9a0', emissive: new Color('#ffb45a'), emissiveIntensity: 0, toneMapped: false });
    return { ribbon, shaftMat, riseMat, riseGeo, inner, bow };
  }, []);

  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const glow = getGlow();
    const open = easeInOutCubic(getOpen());
    res.ribbon.emissiveIntensity = glow * (0.55 + Math.sin(t * 3) * 0.15) + open * 0.3;
    if (lid.current) {
      lid.current.position.set(0, H + open * 0.42, -open * 0.62);
      lid.current.rotation.set(-open * 1.05, 0, open * 0.08);
    }
    const light = Math.min(1, open * 1.4);
    res.shaftMat.uniforms.uTime.value = t;
    res.shaftMat.uniforms.uIntensity.value = light * (0.9 + Math.sin(t * 1.7) * 0.1);
    res.riseMat.uniforms.uTime.value = t * Math.max(0.3, experience.motion);
    res.riseMat.uniforms.uIntensity.value = light;
    res.riseMat.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
    res.inner.emissiveIntensity = light * 3;
    if (shaft.current) shaft.current.visible = light > 0.01;
    if (rise.current) rise.current.visible = light > 0.01;
    if (glowPlane.current) glowPlane.current.visible = light > 0.01;
  });

  const velvet = materials.giftVelvet();
  return (
    <group>
      <RoundedBox args={[W, H, W]} radius={0.03} smoothness={3} material={velvet} position={[0, H / 2, 0]} castShadow receiveShadow />
      <Ribbons width={W} height={H} material={res.ribbon} />
      <mesh ref={glowPlane} material={res.inner} position={[0, H - 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W - 0.06, W - 0.06]} />
      </mesh>

      <group ref={lid} position={[0, H, 0]}>
        <RoundedBox args={[LID_W, LID_H, LID_W]} radius={0.03} smoothness={3} material={velvet} position={[0, LID_H / 2, 0]} castShadow />
        <Ribbons width={LID_W} height={LID_H} material={res.ribbon} />
        <Bow geometry={res.bow} material={res.ribbon} />
      </group>

      <mesh ref={shaft} material={res.shaftMat} position={[0, H + 1.75, 0]}>
        <cylinderGeometry args={[1.05, 0.5, 3.5, 48, 1, true]} />
      </mesh>
      <points ref={rise} geometry={res.riseGeo} material={res.riseMat} position={[0, H, 0]} frustumCulled={false} />
    </group>
  );
}
