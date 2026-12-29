'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry } from 'three';
import { UNMIRRORED_LAYER } from '@/lib/layers';
import { experience } from '@/lib/store';
import { BUDGET } from '@/lib/device';

const COLORS = ['#e8bb72', '#f2c27a', '#ffd9a0', '#f4c7cd', '#e57791', '#c99078'];

interface ConfettiProps {
  /** Width, height and depth of the volume the confetti falls through. */
  area?: [number, number, number];
}

/** Slowly falling, tumbling metallic confetti (one instanced draw call). */
export function Confetti({ area = [16, 9, 12] }: ConfettiProps) {
  const ref = useRef<InstancedMesh>(null);
  const count = BUDGET[experience.quality].confetti;
  const [w, h, d] = area;

  const { geometry, material, pieces } = useMemo(() => {
    const geometry = new PlaneGeometry(0.07, 0.11);
    const material = new MeshStandardMaterial({
      color: '#ffffff', metalness: 0.75, roughness: 0.3, side: DoubleSide,
      emissive: new Color('#3a2208'), emissiveIntensity: 0.4,
    });
    const pieces = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * w,
      y: Math.random() * h,
      z: (Math.random() - 0.5) * d,
      speed: 0.12 + Math.random() * 0.22,
      spin: 0.8 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
    }));
    return { geometry, material, pieces };
  }, [count, w, h, d]);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new Color();
    pieces.forEach((_, i) => m.setColorAt(i, c.set(COLORS[i % COLORS.length])));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [pieces]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  const dummy = useMemo(() => new Object3D(), []);
  useFrame((state) => {
    const m = ref.current;
    if (!m || !m.visible) return;
    const t = state.clock.elapsedTime * Math.max(0.2, experience.motion);
    pieces.forEach((pc, i) => {
      const y = h - ((((h - pc.y) + t * pc.speed) % h) + h) % h;
      dummy.position.set(pc.x + Math.sin(t * 0.6 + pc.phase) * 0.3, y - h / 2, pc.z);
      dummy.rotation.set(t * pc.spin + pc.phase, t * pc.spin * 0.7, pc.phase);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh layers={UNMIRRORED_LAYER} ref={ref} args={[geometry, material, count]} frustumCulled={false} />;
}
