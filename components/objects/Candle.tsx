'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, Points, PointsMaterial, ShaderMaterial } from 'three';
import { getGlowTexture } from '@/lib/textures';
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
  void main() {
    vec2 uv = vUv;
    float t = uTime * (7.0 + vSeed * 3.0 + uWind * 16.0) + vSeed * 40.0;
    // Sway the upper part of the flame; a breath bends and shakes it.
    uv.x += sin(t * 0.7 + uv.y * 3.0) * (0.06 + uWind * 0.2) * uv.y * uv.y;
    uv.x -= uWind * 0.22 * uv.y * uv.y;
    vec2 p = vec2((uv.x - 0.5) * 2.0, uv.y);
    // Teardrop: wide at the bottom, pointed at the top.
    float width = mix(0.55, 0.0, pow(p.y, 0.85)) * smoothstep(0.0, 0.18, p.y);
    float d = abs(p.x) / max(width, 0.001);
    float body = smoothstep(1.0, 0.45, d) * step(p.y, 0.98);
    float flicker = 0.88 + (0.12 + uWind * 0.3) * sin(t) * sin(t * 1.7);
    vec3 outer = vec3(1.0, 0.52, 0.16);
    vec3 inner = vec3(1.0, 0.92, 0.7);
    float coreMask = smoothstep(0.85, 0.2, d) * smoothstep(0.75, 0.25, p.y);
    vec3 col = mix(outer, inner, coreMask) * (2.2 + coreMask * 2.5) * flicker;
    // Faint blue at the base, like a real wick flame.
    col = mix(col, vec3(0.35, 0.45, 1.0), smoothstep(0.18, 0.0, p.y) * 0.5);
    gl_FragColor = vec4(col * uLife, body * flicker * uLife);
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
      <mesh material={glow} scale={0.9 * size} position={[0, 0.05 * size, -0.01]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh material={flame} position={[0, 0.09 * size, 0]}>
        <planeGeometry args={[0.1 * size, 0.24 * size]} />
      </mesh>
    </Billboard>
  );
}

const SMOKE_PARTICLES = 22;
const SMOKE_SECONDS = 3.2;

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
  const smoke = useRef<Points>(null);
  const outAt = useRef(-1);

  const res = useMemo(() => {
    const material = createFlameMaterial();
    const positions = new Float32Array(SMOKE_PARTICLES * 3);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const smokeMat = new PointsMaterial({
      size: 0.09 * size, map: getGlowTexture(), color: '#d9cfc8', transparent: true, opacity: 0,
      depthWrite: false, sizeAttenuation: true,
    });
    const seeds = Array.from({ length: SMOKE_PARTICLES }, (_, i) => ({ delay: (i / SMOKE_PARTICLES) * 1.4, phase: Math.random() * 6.28 }));
    return { material, geometry, smokeMat, seeds };
  }, [size]);

  useEffect(() => () => {
    res.material.dispose();
    res.geometry.dispose();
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
      glowMesh.current.scale.setScalar(0.9 * size * life * (1 - wish.wind * 0.25));
    }

    const now = state.clock.elapsedTime;
    // The clock restarts after the canvas has been paused (see ExperienceCanvas).
    if (outAt.current > now) outAt.current = 0;
    if (life <= 0.02 && outAt.current < 0) outAt.current = now;
    if (life > 0.5) outAt.current = -1;
    const pts = smoke.current;
    if (!pts) return;
    const age = outAt.current < 0 ? -1 : now - outAt.current;
    pts.visible = age >= 0 && age < SMOKE_SECONDS + 1.4;
    if (!pts.visible) return;
    const attr = res.geometry.attributes.position as BufferAttribute;
    res.seeds.forEach((s, i) => {
      const a = Math.max(0, age - s.delay);
      const k = Math.min(1, a / SMOKE_SECONDS);
      attr.setXYZ(i, Math.sin(a * 2.2 + s.phase) * 0.03 * (1 + k * 3), a * 0.32, Math.cos(a * 1.7 + s.phase) * 0.02 * (1 + k * 2));
    });
    attr.needsUpdate = true;
    res.smokeMat.opacity = 0.28 * (1 - Math.min(1, age / (SMOKE_SECONDS + 1.4)));
  });

  return (
    <group position={position}>
      <Billboard>
        <mesh ref={glowMesh} material={materials.glow()} scale={0.9 * size} position={[0, 0.05 * size, -0.01]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <group position={[0, 0.0, 0]}>
          <mesh ref={flameMesh} material={res.material} position={[0, 0.09 * size, 0]}>
            <planeGeometry args={[0.1 * size, 0.24 * size]} />
          </mesh>
        </group>
      </Billboard>
      <points ref={smoke} geometry={res.geometry} material={res.smokeMat} frustumCulled={false} visible={false} />
    </group>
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
