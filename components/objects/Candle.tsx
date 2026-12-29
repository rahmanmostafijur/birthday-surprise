'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Mesh, ShaderMaterial } from 'three';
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
  varying vec2 vUv;
  varying float vSeed;

  float hash(float n) { return fract(sin(n) * 43758.5453); }
  /** Smooth, unrepeating wander: a sine flicker looks mechanical. */
  float wander(float x) {
    float i = floor(x); float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
  }

  void main() {
    float y = vUv.y;
    float t = uTime * (2.4 + uWind * 9.0) + vSeed * 80.0;
    float sway = (wander(t) - 0.5) * 0.34 + (wander(t * 2.7 + 9.0) - 0.5) * 0.16;
    float breathe = 0.86 + 0.14 * wander(t * 1.6 + 31.0);
    // The tip wanders, the wick end stays put; a breath bends the whole flame over.
    float x = (vUv.x - 0.5) * 2.0;
    x += sway * y * y * (1.0 + uWind * 1.6) - uWind * 1.1 * y * y;
    float top = breathe * (1.0 - uWind * 0.22);
    float k = clamp(y / top, 0.0, 1.0);
    // Teardrop: rounded where it leaves the wick, drawn out to a fine tip.
    float width = 0.56 * pow(k, 0.42) * pow(1.0 - k, 0.78) * 1.55;
    float d = abs(x) / max(width, 0.001);
    float body = smoothstep(1.0, 0.5, d) * step(y, top);
    float core = smoothstep(0.8, 0.0, d) * smoothstep(0.98, 0.35, k) * smoothstep(0.03, 0.3, k);

    vec3 rim = vec3(1.0, 0.36, 0.07);
    vec3 mantle = vec3(1.0, 0.68, 0.26);
    vec3 heart = vec3(1.0, 0.94, 0.78);
    vec3 col = mix(rim, mantle, smoothstep(1.0, 0.4, d));
    col = mix(col, heart, core);
    // Cool, nearly clear zone hugging the wick.
    float base = smoothstep(0.24, 0.0, k);
    col = mix(col, vec3(0.16, 0.26, 0.95), base * 0.8);
    float power = (1.5 + core * 2.7) * (0.9 + 0.1 * breathe) * (1.0 - base * 0.6);
    gl_FragColor = vec4(col * power * uLife, body * uLife * (1.0 - base * 0.45));
  }
`;

let flameMaterial: ShaderMaterial | null = null;

/** A flame material. Every copy shares one GPU program (same shader source). */
function createFlameMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: flameVertex,
    fragmentShader: flameFragment,
    uniforms: { uTime: { value: 0 }, uWind: { value: 0 }, uLife: { value: 1 } },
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
const FLAME_W = 0.17;
const FLAME_H = 0.36;
const FLAME_Y = 0.15;

/** Smoke quad, relative to the flame's size. */
const SMOKE_W = 0.95;
const SMOKE_H = 2.3;
/** Seconds over which the wick keeps giving off smoke, and until the last of it is gone. */
const SMOKE_EMIT = 2.4;
const SMOKE_SECONDS = 6;

const smokeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
/** Two strands that leave the wick as one thread, then curl, widen and thin out as they cool. */
const smokeFragment = /* glsl */ `
  uniform float uAge;
  uniform float uSeed;
  varying vec2 vUv;
  float strand(float phase, float y) {
    float loose = y * y;
    float centre = sin(y * 7.0 - uAge * 2.1 + phase) * 0.2 * loose + sin(y * 15.0 - uAge * 3.3 + phase * 2.0) * 0.07 * loose;
    float width = 0.016 + y * 0.085;
    float d = (vUv.x - 0.5 - centre) / width;
    // Denser on one edge, like a turning sheet of smoke.
    return exp(-d * d) * (0.75 + 0.25 * sin(d * 2.6 + y * 9.0 - uAge)) * (0.016 / width * 0.75 + 0.25);
  }
  void main() {
    float y = vUv.y;
    float top = uAge * 0.42;
    float rising = 1.0 - smoothstep(top - 0.22, top, y);
    float gone = (uAge - ${SMOKE_EMIT.toFixed(1)}) * 0.36;
    float emitted = smoothstep(gone - 0.12, gone + 0.16, y);
    float smoke = strand(uSeed, y) + strand(uSeed + 2.4, y) * smoothstep(0.1, 0.45, y);
    float fade = (1.0 - smoothstep(0.45, 1.0, y)) * (1.0 - smoothstep(${(SMOKE_SECONDS - 1.6).toFixed(1)}, ${SMOKE_SECONDS.toFixed(1)}, uAge));
    gl_FragColor = vec4(vec3(0.74, 0.67, 0.7), min(0.55, smoke * 0.55) * rising * emitted * fade);
  }
`;

interface CakeFlameProps extends FlameProps {
  /** Breath progress (experience.wish.progress) at which this flame starts to go out. */
  threshold: number;
}

/**
 * A birthday-cake flame that reacts to Priya's breath: it bends and
 * flickers with `experience.wish.wind`, goes out as `wish.progress` passes
 * its threshold, then lets a thin curl of smoke rise from the wick.
 */
export function CakeFlame({ position, size = 1, threshold }: CakeFlameProps) {
  const flameMesh = useRef<Mesh>(null);
  const glowMesh = useRef<Mesh>(null);
  const smoke = useRef<Mesh>(null);
  const outAt = useRef(-1);

  const res = useMemo(() => {
    const material = createFlameMaterial();
    const smokeMat = new ShaderMaterial({
      vertexShader: smokeVertex,
      fragmentShader: smokeFragment,
      uniforms: { uAge: { value: 0 }, uSeed: { value: threshold * 11 } },
      transparent: true,
      depthWrite: false,
    });
    return { material, smokeMat };
  }, [threshold]);

  useEffect(() => () => {
    res.material.dispose();
    res.smokeMat.dispose();
  }, [res]);

  useFrame((state) => {
    const { wish } = experience;
    const life = 1 - Math.min(1, Math.max(0, (wish.progress - threshold) / 0.12));
    const u = res.material.uniforms;
    u.uTime.value = getFlameMaterial().uniforms.uTime.value;
    u.uWind.value = wish.wind * life;
    u.uLife.value = life;
    const shrink = 0.35 + life * 0.65;
    flameMesh.current?.scale.set(1 - wish.wind * 0.15, shrink * (1 + wish.wind * 0.12), 1);
    if (glowMesh.current) {
      glowMesh.current.visible = life > 0.01;
      glowMesh.current.scale.setScalar(1.15 * size * life * (1 - wish.wind * 0.25));
    }

    const now = state.clock.elapsedTime;
    // The clock restarts after the canvas has been paused (see ExperienceCanvas).
    if (outAt.current > now) outAt.current = 0;
    if (life <= 0.02 && outAt.current < 0) outAt.current = now;
    if (life > 0.5) outAt.current = -1;
    if (!smoke.current) return;
    const age = outAt.current < 0 ? -1 : now - outAt.current;
    smoke.current.visible = age >= 0 && age < SMOKE_SECONDS;
    res.smokeMat.uniforms.uAge.value = Math.max(0, age);
  });

  return (
    <group position={position}>
      <Billboard>
        <mesh ref={glowMesh} material={materials.glow()} scale={1.15 * size} position={[0, 0.12 * size, -0.01]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <mesh ref={flameMesh} material={res.material} position={[0, FLAME_Y * size, 0]}>
          <planeGeometry args={[FLAME_W * size, FLAME_H * size]} />
        </mesh>
        <mesh ref={smoke} material={res.smokeMat} position={[0, (SMOKE_H / 2 + 0.05) * size, 0.01]} visible={false}>
          <planeGeometry args={[SMOKE_W * size, SMOKE_H * size]} />
        </mesh>
      </Billboard>
    </group>
  );
}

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
