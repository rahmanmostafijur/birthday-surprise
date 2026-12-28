'use client';

import { useEffect, useMemo } from 'react';
import { PlaneGeometry } from 'three';
import { LuxuryGiftBox } from '@/components/objects/LuxuryGiftBox';
import { HiddenKey } from '@/components/objects/GoldenKey';
import { VelvetTable } from '@/components/objects/VelvetTable';
import { CandleGroup, type CandleSpec } from '@/components/objects/Candle';
import { RoseCluster } from '@/components/objects/RoseCluster';
import { Column, Floor } from '@/components/atmosphere/Ground';
import { materials } from '@/components/objects/materials';
import { FLOOR_Y, ORIGINS } from '@/lib/world';

const TABLE_HEIGHT = 1.3;
const TABLE_TOP = FLOOR_Y + TABLE_HEIGHT;

const CANDLES: CandleSpec[] = [
  { position: [-1.05, TABLE_TOP + 0.04, 0.35], height: 0.55, radius: 0.1, jar: true },
  { position: [1.1, TABLE_TOP + 0.04, 0.3], height: 0.42, radius: 0.09 },
  { position: [0.85, TABLE_TOP + 0.04, -0.75], height: 0.7, radius: 0.1 },
  { position: [-0.9, TABLE_TOP + 0.04, -0.7], height: 0.36, radius: 0.08 },
  { position: [-3.0, FLOOR_Y, 1.2], height: 0.9, radius: 0.16, jar: true },
  { position: [-2.4, FLOOR_Y, 2.0], height: 0.5, radius: 0.12 },
  { position: [3.0, FLOOR_Y, 1.1], height: 0.8, radius: 0.16, jar: true },
  { position: [2.5, FLOOR_Y, 1.9], height: 0.45, radius: 0.12 },
];

interface DrapesProps {
  position?: [number, number, number];
  rotationY?: number;
}

/** Heavy velvet drapes (far behind the table here; also used in the secret chapter). */
export function Drapes({ position = [0, FLOOR_Y + 6, -9], rotationY = 0 }: DrapesProps) {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(26, 12, 220, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(x * 2.2) * 0.22 + Math.sin(x * 5.3 + 1.1) * 0.07);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={materials.velvet()} position={position} rotation-y={rotationY} receiveShadow />;
}

/** Chapter 5: the gift on a velvet table. */
export function FinaleScene() {
  return (
    <group position={[...ORIGINS.finale]}>
      <Drapes />
      <Floor position={[0, FLOOR_Y, -2]} />
      <group position={[0, FLOOR_Y, 0]}>
        <VelvetTable height={TABLE_HEIGHT} />
      </group>
      <group position={[0, TABLE_TOP + 0.04, 0]} rotation={[0, -0.35, 0]}>
        <LuxuryGiftBox />
      </group>

      <RoseCluster position={[-0.25, TABLE_TOP + 0.04, 0.85]} count={6} radius={0.35} height={0.08} size={0.32} seed={51} />
      <RoseCluster position={[1.05, TABLE_TOP + 0.04, -0.2]} count={5} radius={0.3} height={0.08} size={0.3} seed={53} variant="pink" />
      <RoseCluster position={[-2.6, FLOOR_Y, -0.4]} count={18} radius={1.2} height={0.7} seed={57} />
      <RoseCluster position={[2.7, FLOOR_Y, -0.3]} count={18} radius={1.2} height={0.7} seed={59} />
      <RoseCluster position={[-4.6, FLOOR_Y, -3.5]} count={14} radius={1.2} height={0.5} seed={61} variant="pink" />
      <RoseCluster position={[4.6, FLOOR_Y, -3.5]} count={14} radius={1.2} height={0.5} seed={67} variant="pink" />

      <Column position={[-5.6, FLOOR_Y, -4.5]} />
      <Column position={[5.6, FLOOR_Y, -4.5]} />

      <CandleGroup candles={CANDLES} />
      {/* Hidden key 5: lying on the velvet table beside the gift box. */}
      <HiddenKey id="finale" position={[0.8, TABLE_TOP + 0.1, 0.6]} rotation={[-1.1, 0.2, 0.7]} scale={0.26} />
    </group>
  );
}
