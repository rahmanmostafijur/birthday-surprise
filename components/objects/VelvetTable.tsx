'use client';

import { useEffect, useMemo } from 'react';
import { LatheGeometry, Vector2 } from 'three';
import { materials } from './materials';

export const TABLE_RADIUS = 1.6;

interface VelvetTableProps {
  /** Height of the table top above the floor. */
  height: number;
}

/**
 * Round table dressed in a floor-length velvet cloth. The cloth is a lathe
 * whose skirt is pushed in and out to form soft vertical folds.
 */
export function VelvetTable({ height }: VelvetTableProps) {
  const cloth = useMemo(() => {
    const profile: Vector2[] = [
      new Vector2(0, height + 0.04),
      new Vector2(TABLE_RADIUS - 0.05, height + 0.04),
      new Vector2(TABLE_RADIUS + 0.02, height + 0.01),
      new Vector2(TABLE_RADIUS + 0.05, height - 0.08),
    ];
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      profile.push(new Vector2(TABLE_RADIUS + 0.05 + t * t * 0.42, height - 0.08 - t * (height - 0.08)));
    }
    const g = new LatheGeometry(profile, 160);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r < TABLE_RADIUS + 0.04) continue;
      const drop = 1 - y / height;
      const angle = Math.atan2(z, x);
      const fold = 1 + Math.sin(angle * 22) * 0.035 * drop + Math.sin(angle * 9 + 1.3) * 0.02 * drop;
      pos.setX(i, x * fold);
      pos.setZ(i, z * fold);
    }
    g.computeVertexNormals();
    return g;
  }, [height]);

  useEffect(() => () => cloth.dispose(), [cloth]);

  return (
    <group>
      <mesh geometry={cloth} material={materials.velvet()} castShadow receiveShadow />
      {/* Gold trim along the edge of the table top. */}
      <mesh material={materials.gold()} position={[0, height - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[TABLE_RADIUS + 0.045, 0.018, 8, 128]} />
      </mesh>
    </group>
  );
}
