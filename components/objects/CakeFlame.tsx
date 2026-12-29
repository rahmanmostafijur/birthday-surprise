'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Group, Mesh, ShaderMaterial } from 'three';
import { CANDLE_COUNT, candleAir, candleLife, candleTarget, flameLight } from '@/lib/candles';
import { burning, emberGlow, stepFlame } from '@/lib/flame';
import { experience } from '@/lib/store';
import { FLAME_H, FLAME_W, FLAME_Y, createFlameMaterial, type FlameProps } from './Candle';
import { materials } from './materials';

/** The flame's quad is this much wider than an upright flame, so a bent one is never cut off. */
const SPAN = 3.4;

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
  uniform float uDrift;
  varying vec2 vUv;
  float strand(float phase, float y) {
    float loose = pow(y, 1.45);
    float centre = sin(y * 7.0 - uAge * 2.1 + phase) * 0.17 * loose + sin(y * 15.0 - uAge * 3.3 + phase * 2.0) * 0.07 * loose
      + uDrift * y * (1.0 - 0.5 * y);
    float width = 0.014 + y * 0.095;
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

/** Ember quad and the height of the wick's tip above the flame's foot, in world units. */
const EMBER_SIZE = 0.085;
const WICK_TIP = 0.018;

/** The tip of the wick, still alight: a tiny orange point that cools to dull red. */
const emberFragment = /* glsl */ `
  uniform float uGlow;
  varying vec2 vUv;
  void main() {
    float d = length((vUv - 0.5) * vec2(2.3, 1.7));
    float point = smoothstep(0.3, 0.1, d);
    float halo = exp(-d * d * 9.0) * 0.3;
    vec3 col = mix(vec3(0.75, 0.07, 0.01), vec3(1.0, 0.42, 0.09), uGlow);
    gl_FragColor = vec4(col * (0.6 + uGlow * 2.6), (point + halo) * smoothstep(0.0, 0.25, uGlow));
  }
`;

interface CakeFlameProps extends FlameProps {
  /** Which candle of the cake this is (see lib/candles). */
  index: number;
  /** Where it stands on the cake: -1 left, 1 right. */
  side: number;
}

function createMaterials(index: number) {
  const flame = createFlameMaterial();
  flame.uniforms.uSpan.value = SPAN;
  return {
    flame,
    smoke: new ShaderMaterial({
      vertexShader: smokeVertex,
      fragmentShader: smokeFragment,
      uniforms: { uAge: { value: 0 }, uSeed: { value: (index / CANDLE_COUNT) * 9.7 }, uDrift: { value: 0 } },
      transparent: true,
      depthWrite: false,
    }),
    ember: new ShaderMaterial({
      vertexShader: smokeVertex,
      fragmentShader: emberFragment,
      uniforms: { uGlow: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  };
}

/**
 * A birthday-cake flame that reacts to Priya's breath or touch: it bends with
 * the air, gutters, lets go of the wick and is gone. The wick glows for a
 * moment, and a thin curl of smoke rises from it (see lib/flame).
 */
export function CakeFlame({ position, size = 1, index, side }: CakeFlameProps) {
  const root = useRef<Group>(null);
  const flameMesh = useRef<Mesh>(null);
  const glowMesh = useRef<Mesh>(null);
  const smoke = useRef<Mesh>(null);
  const ember = useRef<Mesh>(null);
  const flame = useRef(burning(index * 3.1));
  const res = useMemo(() => createMaterials(index), [index]);

  useEffect(() => {
    const el = root.current;
    if (el) candleTarget.flames.set(index, el);
    return () => {
      candleTarget.flames.delete(index);
    };
  }, [index]);

  useEffect(() => () => {
    res.flame.dispose();
    res.smoke.dispose();
    res.ember.dispose();
  }, [res]);

  useFrame((_, delta) => {
    const { wish, motion } = experience;
    const air = candleAir(index, wish, side);
    const f = stepFlame(flame.current, candleLife(index, wish), air, delta);
    flame.current = f;

    // Guttering: a weak flame flares and sinks again before it gives up.
    const gutter = 0.5 + 0.5 * Math.sin(f.phase * 5.3 + index) * Math.sin(f.phase * 3.1);
    const light = f.life * (1 - (1 - f.life) * gutter * 0.7) * (1 - air.gust * 0.25);
    flameLight[index] = light;

    const u = res.flame.uniforms;
    u.uTime.value = f.phase * Math.max(0.3, motion);
    u.uWind.value = air.gust;
    u.uLean.value = f.lean * 1.15;
    u.uLife.value = f.life * (1 - (1 - f.life) * gutter * 0.5);
    u.uLift.value = Math.max(0, 0.3 - f.life) * 0.55;
    if (flameMesh.current) flameMesh.current.visible = f.life > 0;
    if (glowMesh.current) {
      glowMesh.current.visible = light > 0.01;
      glowMesh.current.scale.setScalar(1.15 * size * Math.sqrt(light));
      glowMesh.current.position.x = f.lean * 0.05 * size;
    }

    const glow = emberGlow(f, air.gust);
    res.ember.uniforms.uGlow.value = glow;
    if (ember.current) ember.current.visible = glow > 0.005;

    if (!smoke.current) return;
    smoke.current.visible = f.outFor >= 0 && f.outFor < SMOKE_SECONDS;
    res.smoke.uniforms.uAge.value = Math.max(0, f.outFor);
    // The last of the breath carries the smoke along; then it rises straight again.
    res.smoke.uniforms.uDrift.value += (f.lean * 0.3 - res.smoke.uniforms.uDrift.value) * Math.min(1, delta * 1.6);
  });

  return (
    <group ref={root} position={position}>
      <Billboard>
        <mesh ref={glowMesh} material={materials.glow()} scale={1.15 * size} position={[0, 0.12 * size, -0.01]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <mesh ref={flameMesh} material={res.flame} position={[0, FLAME_Y * size, 0]}>
          <planeGeometry args={[FLAME_W * SPAN * size, FLAME_H * size]} />
        </mesh>
        <mesh ref={smoke} material={res.smoke} position={[0, (SMOKE_H / 2 + 0.05) * size, 0.01]} visible={false}>
          <planeGeometry args={[SMOKE_W * size, SMOKE_H * size]} />
        </mesh>
        <mesh ref={ember} material={res.ember} position={[0, WICK_TIP, 0.02]} visible={false}>
          <planeGeometry args={[EMBER_SIZE, EMBER_SIZE]} />
        </mesh>
      </Billboard>
    </group>
  );
}
