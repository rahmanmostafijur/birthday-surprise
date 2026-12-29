'use client';

import { useEffect, useMemo } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, ShaderMaterial } from 'three';
import { createWaxGeometry } from '@/lib/geometry/wax';
import { experience } from '@/lib/store';
import { materials } from './materials';

const flameVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    vUv = uv;
    vec3 wp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vSeed = fract(sin(dot(wp.xz, vec2(12.9898, 78.233))) * 43758.5453);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const flameFragment = /* glsl */ `
  uniform float uTime;
  uniform float uWind;
  uniform float uLife;
  uniform float uLean;
  uniform float uSpan;
  uniform float uLift;
  varying vec2 vUv;
  varying float vSeed;

  float hash(float n) { return fract(sin(n) * 43758.5453); }
  /** Smooth, unrepeating wander: a sine flicker looks mechanical. */
  float wander(float x) {
    float i = floor(x); float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
  }

  void main() {
    // A dying flame lets go of the wick and burns a moment longer above it.
    float y = max(0.0, vUv.y - uLift);
    float t = uTime + vSeed * 80.0;
    float sway = (wander(t) - 0.5) * 0.34 + (wander(t * 2.7 + 9.0) - 0.5) * 0.16;
    float breathe = 0.86 + 0.14 * wander(t * 1.6 + 31.0);
    // The tip wanders, the wick end stays put; moving air bends the whole flame over.
    float x = (vUv.x - 0.5) * 2.0 * uSpan;
    x += sway * y * y * (1.0 + uWind * 1.6) - uLean * (0.5 * y + 1.5 * y * y);
    float top = breathe * (1.0 - uWind * 0.3) * (0.3 + 0.7 * uLife);
    float k = clamp(y / top, 0.0, 1.0);
    // Teardrop: rounded where it leaves the wick, drawn out to a fine tip.
    float width = 0.56 * pow(k, 0.42) * pow(1.0 - k, 0.78) * 1.55 * (0.5 + 0.5 * uLife);
    float d = abs(x) / max(width, 0.001);
    float body = smoothstep(1.0, 0.5, d) * step(y, top) * step(uLift, vUv.y);
    float core = smoothstep(0.8, 0.0, d) * smoothstep(0.98, 0.35, k) * smoothstep(0.03, 0.3, k);

    vec3 rim = vec3(1.0, 0.36, 0.07);
    vec3 mantle = vec3(1.0, 0.68, 0.26);
    vec3 heart = vec3(1.0, 0.94, 0.78);
    vec3 col = mix(rim, mantle, smoothstep(1.0, 0.4, d));
    col = mix(col, heart, core);
    // Cool, nearly clear zone hugging the wick.
    float base = smoothstep(0.24, 0.0, k);
    col = mix(col, vec3(0.16, 0.26, 0.95), base * 0.8);
    // Starved of heat it turns from gold to a deep, thin orange.
    col = mix(vec3(1.0, 0.27, 0.05), col, smoothstep(0.0, 0.55, uLife));
    float power = (1.5 + core * 2.7) * (0.9 + 0.1 * breathe) * (1.0 - base * 0.6);
    gl_FragColor = vec4(col * power * uLife, body * uLife * (1.0 - base * 0.45));
  }
`;

let flameMaterial: ShaderMaterial | null = null;

/** A flame material. Every copy shares one GPU program (same shader source). */
export function createFlameMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: flameVertex,
    fragmentShader: flameFragment,
    uniforms: {
      uTime: { value: 0 }, uWind: { value: 0 }, uLife: { value: 1 },
      uLean: { value: 0 }, uSpan: { value: 1 }, uLift: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
}

function getFlameMaterial(): ShaderMaterial {
  flameMaterial ??= createFlameMaterial();
  return flameMaterial;
}

/** Ticks the shared flame shader. Mount once inside the canvas. */
export function FlameClock() {
  useFrame((state) => {
    getFlameMaterial().uniforms.uTime.value = state.clock.elapsedTime * 2.4 * Math.max(0.3, experience.motion);
  });
  return null;
}

export interface CandleSpec {
  position: [number, number, number];
  height?: number;
  radius?: number;
  jar?: boolean;
}

export interface FlameProps {
  position: [number, number, number];
  size?: number;
}

/** A flickering flame with a soft halo. */
export function Flame({ position, size = 1 }: FlameProps) {
  const flame = getFlameMaterial();
  const glow = materials.glow();
  return (
    <Billboard position={position}>
      <mesh material={glow} scale={1.15 * size} position={[0, 0.12 * size, -0.01]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh material={flame} position={[0, FLAME_Y * size, 0]}>
        <planeGeometry args={[FLAME_W * size, FLAME_H * size]} />
      </mesh>
    </Billboard>
  );
}

/** Flame quad, relative to the flame's size. */
export const FLAME_W = 0.17;
export const FLAME_H = 0.36;
export const FLAME_Y = 0.15;

/** Pillar candle (optionally inside a glass hurricane jar) and the light it spills around its foot. */
export function Candle({ position, height = 0.6, radius = 0.12, jar = false }: CandleSpec) {
  const geometry = useMemo(() => createWaxGeometry(radius, height, position[0] * 5 + position[2] * 3), [radius, height, position]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const pool = radius * 9 + height * 0.8;
  return (
    <group position={position}>
      <mesh geometry={geometry} material={materials.wax()} castShadow receiveShadow />
      <mesh material={materials.candlePool()} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={pool}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh material={materials.wick()} position={[0, height, 0]}>
        <cylinderGeometry args={[0.006, 0.008, 0.08, 6]} />
      </mesh>
      <Flame position={[0, height + 0.02, 0]} size={radius / 0.12} />
      {jar && (
        <>
          <mesh material={materials.darkGlass()} position={[0, height * 0.62, 0]}>
            <cylinderGeometry args={[radius * 1.9, radius * 1.75, height * 1.35, 40, 1, true]} />
          </mesh>
          {/* The polished rim is what makes the jar read as glass. */}
          <mesh material={materials.gold()} position={[0, height * 1.295, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius * 1.9, radius * 0.045, 8, 48]} />
          </mesh>
        </>
      )}
    </group>
  );
}

interface CandleGroupProps {
  candles: CandleSpec[];
}

export function CandleGroup({ candles }: CandleGroupProps) {
  const list = useMemo(() => candles, [candles]);
  return (
    <>
      {list.map((c, i) => (
        <Candle key={i} {...c} />
      ))}
    </>
  );
}
