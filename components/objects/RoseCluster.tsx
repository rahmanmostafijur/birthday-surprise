'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Color, InstancedMesh, Object3D } from 'three';
import { createLeafGeometry, createRoseGeometry } from '@/lib/geometry/flora';
import { mulberry32 } from '@/lib/noise';
import { UNMIRRORED_LAYER } from '@/lib/layers';
import { experience } from '@/lib/store';
import { materials } from './materials';

let roseGeo: BufferGeometry | null = null;
let leafGeo: BufferGeometry | null = null;
const getRoseGeo = (): BufferGeometry => (roseGeo ??= createRoseGeometry(experience.quality));
const getLeafGeo = (): BufferGeometry => (leafGeo ??= createLeafGeometry());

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
  return <instancedMesh layers={UNMIRRORED_LAYER} ref={ref} args={[getRoseGeo(), mat, count]} castShadow />;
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
    const base = variant === 'red' ? ['#c4122f', '#a30d27', '#d8263f'] : ['#f6b3bb', '#fbd3cf', '#ee9aa9'];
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
      <instancedMesh layers={UNMIRRORED_LAYER} ref={roses} args={[getRoseGeo(), petalMat, count]} castShadow />
      <instancedMesh layers={UNMIRRORED_LAYER} ref={leaves} args={[getLeafGeo(), materials.leaf(), leafCount]} />
    </group>
  );
}

/** Where each rose of a spray sits: the first in the corner, the rest climbing the frame. */
const SPRAY = [
  { x: 0, y: 0, size: 0.44, tone: '#c4122f' },
  { x: -0.3, y: -0.06, size: 0.36, tone: '#f6b3bb' },
  { x: 0.06, y: 0.31, size: 0.34, tone: '#fbd3cf' },
  { x: 0.07, y: 0.57, size: 0.27, tone: '#d8263f' },
  { x: 0.05, y: 0.79, size: 0.22, tone: '#f6b3bb' },
] as const;
const SPRAY_LEAVES = 9;

/** One to five roses with leaves, tucked into the corner of a picture frame and facing out of it. */
export function RoseSpray({ count }: { count: number }) {
  const roses = useRef<InstancedMesh>(null);
  const leaves = useRef<InstancedMesh>(null);
  const shown = Math.min(count, SPRAY.length);
  const leafCount = Math.min(SPRAY_LEAVES, 2 + shown * 2);

  useLayoutEffect(() => {
    const d = new Object3D();
    const c = new Color();
    const r = roses.current;
    const l = leaves.current;
    if (!r || !l) return;
    for (let i = 0; i < shown; i++) {
      const s = SPRAY[i];
      d.position.set(s.x, s.y, 0);
      d.rotation.set(Math.PI / 2 - 0.25 + (i % 2) * 0.2, i * 1.7, s.x * 0.8);
      d.scale.setScalar(s.size);
      d.updateMatrix();
      r.setMatrixAt(i, d.matrix);
      r.setColorAt(i, c.set(s.tone));
    }
    for (let i = 0; i < leafCount; i++) {
      const s = SPRAY[i % shown];
      d.position.set(s.x, s.y, -0.02);
      d.rotation.set(0.25, 0, i * 2.4 + 0.6);
      d.scale.setScalar(s.size * 0.85);
      d.updateMatrix();
      l.setMatrixAt(i, d.matrix);
    }
    r.instanceMatrix.needsUpdate = true;
    if (r.instanceColor) r.instanceColor.needsUpdate = true;
    l.instanceMatrix.needsUpdate = true;
  }, [shown, leafCount]);

  const petals = useMemo(() => {
    const m = materials.rosePetal().clone();
    m.color.set('#ffffff');
    return m;
  }, []);
  useEffect(() => () => petals.dispose(), [petals]);

  return (
    <>
      <instancedMesh layers={UNMIRRORED_LAYER} ref={leaves} args={[getLeafGeo(), materials.leaf(), leafCount]} />
      <instancedMesh layers={UNMIRRORED_LAYER} ref={roses} args={[getRoseGeo(), petals, shown]} castShadow />
    </>
  );
}
