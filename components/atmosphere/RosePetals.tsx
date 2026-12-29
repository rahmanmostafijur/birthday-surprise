'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, InstancedMesh, MeshPhysicalMaterial, Object3D, Vector3 } from 'three';
import { createFloatingPetalGeometry } from '@/lib/geometry/flora';
import { UNMIRRORED_LAYER } from '@/lib/layers';
import { experience } from '@/lib/store';
import { BUDGET } from '@/lib/device';

const BOX = new Vector3(18, 11, 24);
const PETAL_COLORS = ['#b3112e', '#c41a3b', '#8f0d26', '#e0566f', '#f08aa0'];

interface Petal {
  base: Vector3;
  fall: number;
  sway: number;
  phase: number;
  spin: Vector3;
  scale: number;
}

const wrap = (v: number, size: number): number => ((((v + size / 2) % size) + size) % size) - size / 2;

/** Rose petals drifting down around the camera, in every chapter. */
export function RosePetals() {
  const mesh = useRef<InstancedMesh>(null);
  const count = BUDGET[experience.quality].petals;

  const { geometry, material, petals } = useMemo(() => {
    const geometry = createFloatingPetalGeometry();
    const material = new MeshPhysicalMaterial({
      color: '#ffffff', roughness: 0.5, sheen: 0.9, sheenColor: new Color('#ff7d95'), sheenRoughness: 0.45,
      side: DoubleSide,
    });
    const petals: Petal[] = Array.from({ length: count }, () => ({
      base: new Vector3((Math.random() - 0.5) * BOX.x, (Math.random() - 0.5) * BOX.y, (Math.random() - 0.5) * BOX.z),
      fall: 0.18 + Math.random() * 0.3,
      sway: 0.3 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      spin: new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.6),
      scale: 0.07 + Math.random() * 0.07,
    }));
    return { geometry, material, petals };
  }, [count]);

  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const c = new Color();
    petals.forEach((_, i) => m.setColorAt(i, c.set(PETAL_COLORS[i % PETAL_COLORS.length])));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [petals]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  const dummy = useMemo(() => new Object3D(), []);
  const time = useRef(0);

  useFrame((state, delta) => {
    const m = mesh.current;
    if (!m) return;
    time.current += Math.min(delta, 0.05) * experience.motion;
    const t = time.current;
    const cam = state.camera.position;
    for (let i = 0; i < petals.length; i++) {
      const pt = petals[i];
      const x = pt.base.x + Math.sin(t * pt.sway + pt.phase) * 0.8;
      const y = pt.base.y - t * pt.fall;
      const z = pt.base.z + Math.cos(t * pt.sway * 0.7 + pt.phase) * 0.6;
      dummy.position.set(cam.x + wrap(x - cam.x, BOX.x), cam.y + wrap(y - cam.y, BOX.y), cam.z + wrap(z - cam.z, BOX.z));
      dummy.rotation.set(pt.phase + t * pt.spin.x, t * pt.spin.y, pt.phase * 0.5 + t * pt.spin.z);
      dummy.scale.setScalar(pt.scale);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh layers={UNMIRRORED_LAYER} ref={mesh} args={[geometry, material, count]} frustumCulled={false} />;
}
