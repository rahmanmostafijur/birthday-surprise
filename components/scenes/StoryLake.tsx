'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import { Floor } from '@/components/atmosphere/Ground';
import { materials } from '@/components/objects/materials';
import { createLotusGeometry } from '@/lib/geometry/flora';
import { mulberry32 } from '@/lib/noise';
import { experience, isAway } from '@/lib/store';
import { SCENES } from '@/lib/timeline';

export const WATER_Y = -2.0;
const UP = new Vector3(0, 1, 0);

/** The still lake beneath "Our Story" and "Reasons I Love You". It follows the camera. */
export function Lake() {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const p = experience.progress;
    if (ref.current) ref.current.visible = !isAway() && p > SCENES.story[0] + 0.01 && p < SCENES.finale[0] + 0.015;
  });
  return (
    <group ref={ref} visible={false}>
      <Floor position={[0, WATER_Y, 0]} surface="water" />
    </group>
  );
}

interface Light {
  x: number;
  z: number;
  scale: number;
  turn: number;
  phase: number;
}

/** Scatters lotus lights along both banks of the path, leaving its middle clear. */
function placeLights(curve: CatmullRomCurve3, count: number): Light[] {
  const rnd = mulberry32(5);
  const side = new Vector3();
  return Array.from({ length: count }, (_, i) => {
    const t = Math.min(1, (i + rnd() * 0.8) / count);
    const p = curve.getPointAt(t);
    side.crossVectors(curve.getTangentAt(t), UP).normalize();
    const away = (i % 2 === 0 ? 1 : -1) * (1.3 + rnd() ** 1.6 * 6.5);
    return { x: p.x + side.x * away, z: p.z + side.z * away, scale: 0.15 + rnd() * 0.12, turn: rnd() * 6, phase: rnd() * 6.28 };
  });
}

/** Lotus lamps adrift on the lake, each with its glow on the water. */
export function LotusLights({ curve }: { curve: CatmullRomCurve3 }) {
  const lotus = useRef<InstancedMesh>(null);
  const glow = useRef<InstancedMesh>(null);
  const count = experience.quality === 'high' ? 54 : 34;
  const lights = useMemo(() => placeLights(curve, count), [curve, count]);
  const res = useMemo(() => ({
    geometry: createLotusGeometry(),
    material: new MeshBasicMaterial({ vertexColors: true, side: 2 }),
  }), []);
  useEffect(() => () => {
    res.geometry.dispose();
    res.material.dispose();
  }, [res]);
  const d = useMemo(() => new Object3D(), []);

  useLayoutEffect(() => {
    const m = glow.current;
    if (!m) return;
    lights.forEach((l, i) => {
      d.position.set(l.x, WATER_Y + 0.015, l.z);
      d.rotation.set(-Math.PI / 2, 0, 0);
      d.scale.setScalar(l.scale * 9);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [lights, d]);

  useFrame((state) => {
    const m = lotus.current;
    if (!m) return;
    const t = state.clock.elapsedTime * experience.motion;
    lights.forEach((l, i) => {
      d.position.set(l.x, WATER_Y + 0.03 + Math.sin(t * 0.8 + l.phase) * 0.015, l.z);
      d.rotation.set(Math.sin(t * 0.6 + l.phase) * 0.05, l.turn + t * 0.05, Math.cos(t * 0.7 + l.phase) * 0.05);
      d.scale.setScalar(l.scale);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={glow} args={[undefined, materials.candlePool(), count]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
      <instancedMesh ref={lotus} args={[res.geometry, res.material, count]} frustumCulled={false} />
    </>
  );
}

const threadVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const threadFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    float flow = pow(0.5 + 0.5 * sin(vUv.x * 95.0 - uTime * 1.3), 6.0);
    float fade = smoothstep(1.2, 3.5, vDepth) * (1.0 - smoothstep(7.0, 15.0, vDepth));
    gl_FragColor = vec4(vec3(1.0, 0.66, 0.32) * (0.45 + flow * 1.9), fade * (0.35 + flow * 0.65));
  }
`;

/** One golden thread that runs from chapter to chapter; it is what later joins the stars. */
export function GoldenThread({ curve }: { curve: CatmullRomCurve3 }) {
  const res = useMemo(() => {
    const points = Array.from({ length: 61 }, (_, i) => {
      const t = i / 60;
      return curve.getPointAt(t).setY(WATER_Y + 0.16 + Math.sin(t * 34) * 0.07 + Math.sin(t * 13) * 0.05);
    });
    return {
      geometry: new TubeGeometry(new CatmullRomCurve3(points), 420, 0.011, 6, false),
      material: new ShaderMaterial({
        vertexShader: threadVertex, fragmentShader: threadFragment, uniforms: { uTime: { value: 0 } },
        transparent: true, depthWrite: false, blending: AdditiveBlending,
      }),
    };
  }, [curve]);
  useEffect(() => () => {
    res.geometry.dispose();
    res.material.dispose();
  }, [res]);
  useFrame((state) => {
    res.material.uniforms.uTime.value = state.clock.elapsedTime * experience.motion;
  });
  return <mesh geometry={res.geometry} material={res.material} />;
}
