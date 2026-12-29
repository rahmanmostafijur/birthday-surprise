'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ShaderMaterial, Vector3 } from 'three';
import { experience } from '@/lib/store';
import { BUDGET } from '@/lib/device';

/*
 * Camera-relative particle volumes. Each particle lives in a box that wraps
 * around the camera, so a fixed, small number of particles fills the whole
 * journey without ever being culled or re-allocated.
 */

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uMotion;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uMaxSize;
  uniform float uNear;
  uniform float uRise;
  attribute vec3 aSeed;
  attribute vec3 color;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float t = uTime * uMotion;
    vec3 drift = vec3(
      sin(t * (0.15 + aSeed.x * 0.2) + aSeed.y * 6.283) * 0.7,
      t * uRise * (0.4 + aSeed.z) + sin(t * 0.3 + aSeed.x * 9.0) * 0.25,
      cos(t * (0.12 + aSeed.z * 0.15) + aSeed.x * 6.283) * 0.6
    );
    vec3 rel = mod(position + drift - uCam + uBox * 0.5, uBox) - uBox * 0.5;
    vec4 mv = viewMatrix * vec4(uCam + rel, 1.0);
    gl_Position = projectionMatrix * mv;

    vec3 edge = abs(rel) / (uBox * 0.5);
    float edgeFade = 1.0 - smoothstep(0.7, 1.0, max(max(edge.x, edge.y), edge.z));
    float twinkle = 0.55 + 0.45 * sin(t * (0.8 + aSeed.y * 2.5) + aSeed.x * 40.0);
    vAlpha = twinkle * edgeFade * smoothstep(uNear * 0.4, uNear, -mv.z);
    vColor = color;
    gl_PointSize = uSize * (0.5 + aSeed.z) * uPixelRatio * (220.0 / max(1.0, -mv.z));
    gl_PointSize = min(gl_PointSize, uMaxSize * uPixelRatio);
  }
`;

const fragment = /* glsl */ `
  uniform float uOpacity;
  uniform float uSharp;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, uSharp);
    gl_FragColor = vec4(vColor * (1.0 + a), a * vAlpha * uOpacity);
  }
`;

interface WrapParticlesProps {
  count: number;
  box: [number, number, number];
  size: number;
  colors: string[];
  opacity: number;
  near?: number;
  rise?: number;
  sharp?: number;
  /** Largest a particle may appear, in CSS pixels: up close they would turn into blurry discs. */
  maxSize?: number;
  /** Offset of the box centre along the camera's view (negative = ahead). */
  ahead?: number;
}

function WrapParticles({ count, box, size, colors, opacity, near = 1, rise = 0.05, sharp = 1.6, maxSize = 14, ahead = 0 }: WrapParticlesProps) {
  const gl = useThree((s) => s.gl);

  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = colors.map((c) => new Color(c));
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * box[0], (Math.random() - 0.5) * box[1], (Math.random() - 0.5) * box[2]], i * 3);
      seed.set([Math.random(), Math.random(), Math.random()], i * 3);
      const c = palette[Math.floor(Math.random() * palette.length)];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(pos, 3));
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 3));
    geometry.setAttribute('color', new BufferAttribute(col, 3));
    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTime: { value: 0 },
        uMotion: { value: 1 },
        uCam: { value: new Vector3() },
        uBox: { value: new Vector3(...box) },
        uSize: { value: size },
        uPixelRatio: { value: 1 },
        uMaxSize: { value: maxSize },
        uNear: { value: near },
        uRise: { value: rise },
        uOpacity: { value: opacity },
        uSharp: { value: sharp },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    return { geometry, material };
  }, [count, box, size, colors, opacity, near, rise, sharp, maxSize]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  const forward = useMemo(() => new Vector3(), []);
  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uMotion.value = experience.motion;
    u.uPixelRatio.value = gl.getPixelRatio();
    state.camera.getWorldDirection(forward);
    u.uCam.value.copy(state.camera.position).addScaledVector(forward, -ahead);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

const DUST_BOX: [number, number, number] = [26, 14, 34];
const FIREFLY_BOX: [number, number, number] = [22, 10, 26];
const BOKEH_BOX: [number, number, number] = [90, 34, 70];
/* Constants, because a new array would rebuild the particles whenever a phone's address bar hides. */
const DUST_COLORS = ['#ffd08a', '#e8bb72', '#ffcb83', '#f4c7cd'];
const FIREFLY_COLORS = ['#ffcb83', '#ffe0a8'];
const BOKEH_COLORS = ['#e8bb72', '#c99078', '#ff9f7a', '#f4c7cd'];

/** Fine golden dust drifting through every scene. */
export function GoldenDust() {
  const b = BUDGET[experience.quality];
  return (
    <WrapParticles
      count={b.particles}
      box={DUST_BOX}
      size={0.32}
      colors={DUST_COLORS}
      opacity={0.75}
      near={1.2}
      rise={0.03}
    />
  );
}

/** Larger warm points that pulse like fireflies. */
export function Fireflies() {
  const b = BUDGET[experience.quality];
  return (
    <WrapParticles
      count={b.fireflies}
      box={FIREFLY_BOX}
      size={1.1}
      colors={FIREFLY_COLORS}
      opacity={0.9}
      near={2}
      rise={0.08}
      sharp={3}
      maxSize={22}
    />
  );
}

/** A few faint, distant lights: enough for depth without hazing the picture. */
export function Bokeh() {
  const b = BUDGET[experience.quality];
  return (
    <WrapParticles
      count={b.bokeh}
      box={BOKEH_BOX}
      size={14}
      colors={BOKEH_COLORS}
      opacity={0.1}
      near={22}
      rise={0.01}
      sharp={1.1}
      maxSize={70}
      ahead={-38}
    />
  );
}
