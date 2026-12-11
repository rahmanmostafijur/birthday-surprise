'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Color, InstancedMesh, Object3D } from 'three';
import { createLeafGeometry, createRoseGeometry } from '@/lib/geometry/flora';
import { materials } from './materials';

let roseGeo: BufferGeometry | null = null;
let leafGeo: BufferGeometry | null = null;
const getRoseGeo = (): BufferGeometry => (roseGeo ??= createRoseGeometry());
const getLeafGeo = (): BufferGeometry => (leafGeo ??= createLeafGeometry());

/** Small deterministic PRNG so clusters look the same on every visit. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RoseClusterProps {
  position: [number, number, number];
  count?: number;
  /** Footprint radius of the cluster. */
  radius?: number;
  /** Height of the mound the roses sit on. */
  height?: number;
  variant?: 'red' | 'pink';
  size?: number;
  seed?: number;
}

interface RoseRingProps {
  radius: number;
  y: number;
  count: number;
  size?: number;
  variant?: 'red' | 'pink';
  /** Outward tilt of each rose, in radians. */
  tilt?: number;
}

/** Roses evenly spaced on a circle, e.g. around a cake tier. */
export function RoseRing({ radius, y, count, size = 0.3, variant = 'pink', tilt = 0.5 }: RoseRingProps) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      d.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
      d.rotation.set(0, -a + Math.PI / 2, 0);
      d.rotateX(tilt);
      d.scale.setScalar(size * (i % 2 === 0 ? 1 : 0.82));
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [radius, y, count, size, tilt]);
  const mat = variant === 'red' ? materials.rosePetal() : materials.pinkRose();
  return <instancedMesh ref={ref} args={[getRoseGeo(), mat, count]} castShadow />;
}

/** A mound of roses with leaves, fully instanced (2 draw calls). */
export function RoseCluster({
  position, count = 14, radius = 0.9, height = 0.5, variant = 'red', size = 0.55, seed = 1,
}: RoseClusterProps) {
  const roses = useRef<InstancedMesh>(null);
  const leaves = useRef<InstancedMesh>(null);
  const leafCount = Math.round(count * 1.6);

  const placements = useMemo(() => {
    const rnd = mulberry32(seed);
    const items = Array.from({ length: count }, () => {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * radius;
      const y = height * (1 - (r / radius) ** 2) + rnd() * 0.08;
      return {
        pos: [Math.cos(a) * r, y, Math.sin(a) * r] as const,
        rot: [(rnd() - 0.5) * 0.9 - (r / radius) * 0.5 * Math.sign(Math.cos(a)), rnd() * Math.PI * 2, (rnd() - 0.5) * 0.9] as const,
        scale: size * (0.75 + rnd() * 0.45),
        tint: rnd(),
      };
    });
    const leafItems = Array.from({ length: leafCount }, () => {
      const a = rnd() * Math.PI * 2;
      const r = (0.4 + rnd() * 0.75) * radius;
      return {
        pos: [Math.cos(a) * r, Math.max(0.02, height * (1 - (r / radius) ** 2) * 0.7), Math.sin(a) * r] as const,
        rot: [1.1 + rnd() * 0.5, -a + Math.PI / 2, 0] as const,
        scale: size * (0.45 + rnd() * 0.3),
      };
    });
    return { items, leafItems };
  }, [count, leafCount, radius, height, size, seed]);

  useLayoutEffect(() => {
    const d = new Object3D();
    const c = new Color();
    const base = variant === 'red' ? ['#b3112e', '#9c0e28', '#c8203f'] : ['#f08aa0', '#f6a5b6', '#e57791'];
    const r = roses.current;
    const l = leaves.current;
    if (!r || !l) return;
    placements.items.forEach((it, i) => {
      d.position.set(...it.pos);
      d.rotation.set(...it.rot);
      d.scale.setScalar(it.scale);
      d.updateMatrix();
      r.setMatrixAt(i, d.matrix);
      r.setColorAt(i, c.set(base[Math.floor(it.tint * base.length)]));
    });
    placements.leafItems.forEach((it, i) => {
      d.position.set(...it.pos);
      d.rotation.set(...it.rot);
      d.scale.setScalar(it.scale);
      d.updateMatrix();
      l.setMatrixAt(i, d.matrix);
    });
    r.instanceMatrix.needsUpdate = true;
    if (r.instanceColor) r.instanceColor.needsUpdate = true;
    l.instanceMatrix.needsUpdate = true;
  }, [placements, variant]);

  const petalMat = useMemo(() => {
    const m = (variant === 'red' ? materials.rosePetal() : materials.pinkRose()).clone();
    m.color.set('#ffffff');
    return m;
  }, [variant]);
  useEffect(() => () => petalMat.dispose(), [petalMat]);

  return (
    <group position={position}>
      <instancedMesh ref={roses} args={[getRoseGeo(), petalMat, count]} castShadow />
      <instancedMesh ref={leaves} args={[getLeafGeo(), materials.leaf(), leafCount]} />
    </group>
  );
}
