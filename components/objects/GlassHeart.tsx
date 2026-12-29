'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Points,
  PointsMaterial,
  ShaderMaterial,
} from 'three';
import { createHeartShape } from '@/lib/geometry/heart';
import { getGlowTexture } from '@/lib/textures';
import { UNMIRRORED_LAYER } from '@/lib/layers';
import { experience } from '@/lib/store';

const CORE_SCALE = 0.62;

const coreVertex = /* glsl */ `
  varying vec2 vPos;
  void main() { vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
/** An ember rather than a flat red cut-out: warm at the heart, deep rose at the rim. */
const coreFragment = /* glsl */ `
  uniform float uGlow;
  varying vec2 vPos;
  void main() {
    float r = length(vPos) / ${CORE_SCALE.toFixed(2)};
    vec3 col = mix(vec3(1.0, 0.42, 0.34), vec3(0.8, 0.05, 0.13), smoothstep(0.0, 0.55, r));
    col = mix(col, vec3(0.26, 0.005, 0.04), smoothstep(0.45, 1.1, r));
    gl_FragColor = vec4(col * uGlow, 1.0);
  }
`;

function heartGeometry(scale: number, depth: number, bevel: number): ExtrudeGeometry {
  const g = new ExtrudeGeometry(createHeartShape(scale, 128), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: 10,
    curveSegments: 64,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

function orbitGeometry(count: number): BufferGeometry {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.6 + Math.random() * 1.2;
    pos.set([Math.cos(a) * r, (Math.random() - 0.5) * 1.6, Math.sin(a) * r], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  return g;
}

/** Translucent rose-gold glass heart with a softly pulsing inner light. */
export function GlassHeart() {
  const root = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const orbit = useRef<Points>(null);

  const res = useMemo(() => {
    const shell = heartGeometry(1.15, 0.55, 0.32);
    const core = heartGeometry(CORE_SCALE, 0.3, 0.18);
    const glass = new MeshPhysicalMaterial({
      color: '#ffd3d6',
      transmission: 1,
      thickness: 1.4,
      roughness: 0.08,
      ior: 1.45,
      attenuationColor: new Color('#d8506e'),
      attenuationDistance: 1.6,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      iridescence: 0.25,
      envMapIntensity: 1.6,
      specularIntensity: 1,
    });
    const coreMat = new ShaderMaterial({
      vertexShader: coreVertex, fragmentShader: coreFragment, uniforms: { uGlow: { value: 2 } }, toneMapped: false,
    });
    const halo = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#ff7a92', transparent: true, opacity: 0.45,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const orbitGeo = orbitGeometry(experience.quality === 'high' ? 260 : 120);
    const orbitMat = new PointsMaterial({
      size: 0.06, map: getGlowTexture(), color: '#ffd08a', transparent: true,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    return { shell, core, glass, coreMat, halo, orbitGeo, orbitMat };
  }, []);

  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const m = experience.motion;
    const beatPulse = Math.pow(Math.max(0, Math.sin(t * 2.2)), 8) * 0.06 + Math.pow(Math.max(0, Math.sin(t * 2.2 - 0.5)), 10) * 0.04;
    if (root.current) {
      root.current.rotation.y = Math.sin(t * 0.3) * 0.35 * m;
      root.current.position.y = Math.sin(t * 0.7) * 0.06 * m;
      root.current.scale.setScalar(1 + beatPulse * m);
    }
    if (inner.current) inner.current.scale.setScalar(1 + beatPulse * 2 * m);
    res.coreMat.uniforms.uGlow.value = 2 + beatPulse * 14;
    if (orbit.current) orbit.current.rotation.y += delta * 0.25 * Math.max(0.2, m);
  });

  return (
    <group>
      <mesh material={res.halo} position={[0, 0, -1.2]} scale={7}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <points ref={orbit} geometry={res.orbitGeo} material={res.orbitMat} />
      <group ref={root}>
        <group ref={inner}>
          <mesh geometry={res.core} material={res.coreMat} />
        </group>
        <mesh layers={UNMIRRORED_LAYER} geometry={res.shell} material={res.glass} />
      </group>
    </group>
  );
}
