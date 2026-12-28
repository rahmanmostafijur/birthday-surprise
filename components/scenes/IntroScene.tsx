'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, PointsMaterial, Vector3 } from 'three';
import { GoldenHeartLock } from '@/components/objects/GoldenHeartLock';
import { HiddenKey } from '@/components/objects/GoldenKey';
import { CandleGroup, type CandleSpec } from '@/components/objects/Candle';
import { RoseCluster } from '@/components/objects/RoseCluster';
import { Balustrade, Column, Floor } from '@/components/atmosphere/Ground';
import { getGlowTexture } from '@/lib/textures';
import { BEATS, beat, easeOutCubic } from '@/lib/timeline';
import { FLOOR_Y } from '@/lib/world';
import { experience } from '@/lib/store';

const CANDLES: CandleSpec[] = [
  { position: [-4.3, FLOOR_Y, 1.6], height: 0.75, radius: 0.16, jar: true },
  { position: [-3.7, FLOOR_Y, 2.3], height: 0.45, radius: 0.12 },
  { position: [-4.9, FLOOR_Y, 0.4], height: 1.0, radius: 0.15 },
  { position: [4.2, FLOOR_Y, 1.8], height: 0.8, radius: 0.16, jar: true },
  { position: [3.6, FLOOR_Y, 2.5], height: 0.5, radius: 0.12 },
  { position: [5.0, FLOOR_Y, 0.6], height: 0.62, radius: 0.13 },
  { position: [-2.2, FLOOR_Y, -4.2], height: 0.4, radius: 0.1 },
  { position: [2.4, FLOOR_Y, -4.0], height: 0.5, radius: 0.1 },
  { position: [-6.2, FLOOR_Y + 1.15, -6.6], height: 0.4, radius: 0.1 },
  { position: [6.0, FLOOR_Y + 1.15, -6.6], height: 0.45, radius: 0.1 },
];

/** Golden sparks that explode out of the heart as it opens. */
function HeartBurst() {
  const ref = useRef<Points>(null);
  const count = experience.quality === 'high' ? 700 : 300;

  const { geometry, material, dirs } = useMemo(() => {
    const dirs: Vector3[] = Array.from({ length: count }, () =>
      new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.8)
        .normalize()
        .multiplyScalar(2 + Math.random() * 7),
    );
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    const material = new PointsMaterial({
      size: 0.09, map: getGlowTexture(), color: '#ffd08a', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    return { geometry, material, dirs };
  }, [count]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame(() => {
    const b = beat(experience.progress, BEATS.burst);
    const pts = ref.current;
    if (!pts) return;
    pts.visible = b > 0 && b < 1;
    if (!pts.visible) return;
    const e = easeOutCubic(b);
    const attr = geometry.attributes.position as BufferAttribute;
    for (let i = 0; i < count; i++) {
      const d = dirs[i];
      attr.setXYZ(i, d.x * e, 0.2 + d.y * e - b * b * 0.8, d.z * e);
    }
    attr.needsUpdate = true;
    material.opacity = Math.sin(b * Math.PI);
    material.size = 0.06 + b * 0.08;
  });

  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} />;
}

/** Chapter 1: a moonlit marble terrace and the golden heart lock. */
export function IntroScene() {
  return (
    <group>
      <GoldenHeartLock />
      <HeartBurst />
      {/* Hidden key 1: floating just beside the heart's lower edge, gold on gold. */}
      <HiddenKey id="intro" position={[1.42, -1.02, 0.65]} rotation={[0.1, -0.4, -0.75]} scale={0.32} />

      <Floor position={[0, FLOOR_Y, -4]} />
      <Column position={[-6.4, FLOOR_Y, -1.2]} />
      <Column position={[6.4, FLOOR_Y, -1.2]} />
      <Column position={[-7.6, FLOOR_Y, -6.2]} scale={0.95} />
      <Column position={[7.6, FLOOR_Y, -6.2]} scale={0.95} />
      <Balustrade position={[0, FLOOR_Y, -7.2]} width={14} />

      <RoseCluster position={[-5.3, FLOOR_Y, 1.0]} count={22} radius={1.3} height={0.7} seed={3} />
      <RoseCluster position={[5.4, FLOOR_Y, 1.2]} count={22} radius={1.3} height={0.7} seed={7} />
      <RoseCluster position={[-6.4, FLOOR_Y, -1.2]} count={14} radius={1.0} height={0.5} seed={11} />
      <RoseCluster position={[6.4, FLOOR_Y, -1.2]} count={14} radius={1.0} height={0.5} seed={13} />
      <RoseCluster position={[-6.8, FLOOR_Y + 1.15, -7.1]} count={10} radius={0.9} height={0.35} seed={17} variant="pink" />
      <RoseCluster position={[6.8, FLOOR_Y + 1.15, -7.1]} count={10} radius={0.9} height={0.35} seed={19} variant="pink" />
      <RoseCluster position={[-3.2, FLOOR_Y, 3.4]} count={9} radius={0.7} height={0.35} seed={23} />
      <RoseCluster position={[3.3, FLOOR_Y, 3.3]} count={9} radius={0.7} height={0.35} seed={29} />

      <CandleGroup candles={CANDLES} />
    </group>
  );
}
