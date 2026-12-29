'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three';
import { experience } from '@/lib/store';

const vertex = /* glsl */ `
  uniform float uBurst;
  uniform float uTime;
  uniform float uPixelRatio;
  attribute vec3 aDir;
  attribute vec3 aSeed;
  varying float vAlpha;
  void main() {
    float b = uBurst;
    float e = 1.0 - pow(1.0 - b, 3.0);
    // Burst outward, then drift upward in a slow golden spiral.
    float swirl = b * 3.2 * (0.5 + aSeed.x);
    vec3 d = aDir * e * (2.5 + aSeed.y * 5.5);
    vec3 p = vec3(d.x * cos(swirl) - d.z * sin(swirl), d.y + b * b * (1.5 + aSeed.z * 2.5), d.x * sin(swirl) + d.z * cos(swirl));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.6 + 0.4 * sin(uTime * (3.0 + aSeed.x * 6.0) + aSeed.y * 30.0);
    vAlpha = sin(min(1.0, b * 1.15) * 3.14159) * twinkle;
    // Mostly fine sparks, a few larger ones; none may swell into a snowball near the lens.
    float size = (0.9 + pow(aSeed.z, 4.0) * 3.4) * (30.0 / max(1.0, -mv.z));
    gl_PointSize = min(size, 13.0) * uPixelRatio;
    vAlpha *= smoothstep(1.5, 4.0, -mv.z);
  }
`;

const fragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(mix(vec3(1.0, 0.5, 0.16), vec3(1.0, 0.82, 0.5), a) * (1.0 + a * 1.1), a * a * vAlpha);
  }
`;

function buildGeometry(count: number): BufferGeometry {
  const pos = new Float32Array(count * 3);
  const dir = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const y = Math.random() * 1.25 - 0.3;
    const r = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y)));
    dir.set([Math.cos(theta) * r, y, Math.sin(theta) * r], i * 3);
    seed.set([Math.random(), Math.random(), Math.random()], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aDir', new BufferAttribute(dir, 3));
  g.setAttribute('aSeed', new BufferAttribute(seed, 3));
  return g;
}

interface WishBurstProps {
  position: [number, number, number];
}

/** Thousands of golden sparks released when the last candle goes out. */
export function WishBurst({ position }: WishBurstProps) {
  const ref = useRef<Points>(null);
  const gl = useThree((s) => s.gl);
  const count = experience.quality === 'high' ? 2400 : 1000;

  const { geometry, material } = useMemo(() => ({
    geometry: buildGeometry(count),
    material: new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uBurst: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  }), [count]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame((state) => {
    const b = experience.wish.burst;
    if (ref.current) ref.current.visible = b > 0 && b < 1;
    material.uniforms.uBurst.value = b;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return <points ref={ref} position={position} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}
