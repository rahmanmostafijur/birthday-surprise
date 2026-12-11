'use client';

import { useMemo } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, ShaderMaterial } from 'three';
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
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    vec2 uv = vUv;
    float t = uTime * (7.0 + vSeed * 3.0) + vSeed * 40.0;
    // Sway the upper part of the flame.
    uv.x += sin(t * 0.7 + uv.y * 3.0) * 0.06 * uv.y * uv.y;
    vec2 p = vec2((uv.x - 0.5) * 2.0, uv.y);
    // Teardrop: wide at the bottom, pointed at the top.
    float width = mix(0.55, 0.0, pow(p.y, 0.85)) * smoothstep(0.0, 0.18, p.y);
    float d = abs(p.x) / max(width, 0.001);
    float body = smoothstep(1.0, 0.45, d) * step(p.y, 0.98);
    float flicker = 0.88 + 0.12 * sin(t) * sin(t * 1.7);
    vec3 outer = vec3(1.0, 0.52, 0.16);
    vec3 inner = vec3(1.0, 0.92, 0.7);
    float coreMask = smoothstep(0.85, 0.2, d) * smoothstep(0.75, 0.25, p.y);
    vec3 col = mix(outer, inner, coreMask) * (2.2 + coreMask * 2.5) * flicker;
    // Faint blue at the base, like a real wick flame.
    col = mix(col, vec3(0.35, 0.45, 1.0), smoothstep(0.18, 0.0, p.y) * 0.5);
    gl_FragColor = vec4(col, body * flicker);
  }
`;

let flameMaterial: ShaderMaterial | null = null;

function getFlameMaterial(): ShaderMaterial {
  if (!flameMaterial) {
    flameMaterial = new ShaderMaterial({
      vertexShader: flameVertex,
      fragmentShader: flameFragment,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    });
  }
  return flameMaterial;
}

/** Ticks the shared flame shader. Mount once inside the canvas. */
export function FlameClock() {
  useFrame((state) => {
    getFlameMaterial().uniforms.uTime.value = state.clock.elapsedTime * Math.max(0.3, experience.motion);
  });
  return null;
}

export interface CandleSpec {
  position: [number, number, number];
  height?: number;
  radius?: number;
  jar?: boolean;
}

interface FlameProps {
  position: [number, number, number];
  size?: number;
}

/** A flickering flame with a soft halo. */
export function Flame({ position, size = 1 }: FlameProps) {
  const flame = getFlameMaterial();
  const glow = materials.glow();
  return (
    <Billboard position={position}>
      <mesh material={glow} scale={0.9 * size} position={[0, 0.05 * size, -0.01]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh material={flame} position={[0, 0.09 * size, 0]}>
        <planeGeometry args={[0.1 * size, 0.24 * size]} />
      </mesh>
    </Billboard>
  );
}

/** Pillar candle (optionally inside a glass hurricane jar). */
export function Candle({ position, height = 0.6, radius = 0.12, jar = false }: CandleSpec) {
  const wax = materials.wax();
  return (
    <group position={position}>
      <mesh material={wax} position={[0, height / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius * 1.02, height, 28]} />
      </mesh>
      <mesh position={[0, height + 0.025, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 0.05, 6]} />
        <meshBasicMaterial color="#1a0d06" />
      </mesh>
      <Flame position={[0, height + 0.03, 0]} size={radius / 0.12} />
      {jar && (
        <mesh material={materials.darkGlass()} position={[0, height * 0.62, 0]}>
          <cylinderGeometry args={[radius * 1.9, radius * 1.75, height * 1.35, 32, 1, true]} />
        </mesh>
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
