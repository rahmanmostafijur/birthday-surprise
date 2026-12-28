'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import { InstancedMesh, MeshPhysicalMaterial, Object3D } from 'three';
import { CakeFlame } from './Candle';
import { RoseRing } from './RoseCluster';
import { materials } from './materials';

interface Tier {
  radius: number;
  height: number;
  y: number;
}

const PLATE_Y = 0;
const TIERS: Tier[] = [
  { radius: 1.2, height: 0.82, y: 0.07 },
  { radius: 0.8, height: 0.62, y: 0.89 },
];
const CANDLE_COUNT = 7;
const CANDLE_RING = 0.48;
const CANDLE_HEIGHT = 0.36;
/** Order in which the candles go out (index → turn), so it feels natural, not sequential. */
const OUT_ORDER = [6, 2, 4, 0, 5, 1, 3];

/** Pearl beading along the top and bottom edge of each tier. */
function Pearls() {
  const ref = useRef<InstancedMesh>(null);
  const rings = useMemo(
    () => TIERS.flatMap((t) => [
      { r: t.radius + 0.015, y: t.y + 0.035, n: Math.round(t.radius * 58) },
      { r: t.radius - 0.01, y: t.y + t.height, n: Math.round(t.radius * 52) },
    ]),
    [],
  );
  const total = rings.reduce((s, r) => s + r.n, 0);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    let i = 0;
    rings.forEach((ring) => {
      for (let k = 0; k < ring.n; k++) {
        const a = (k / ring.n) * Math.PI * 2;
        d.position.set(Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r);
        d.scale.setScalar(1);
        d.updateMatrix();
        m.setMatrixAt(i++, d.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  }, [rings]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, total]} castShadow>
      <sphereGeometry args={[0.04, 12, 8]} />
      <meshPhysicalMaterial color="#fff6ee" roughness={0.18} clearcoat={1} sheen={0.6} sheenColor="#ffd9e2" />
    </instancedMesh>
  );
}

/** Two-tier cream cake on a gold stand with pink roses and lit candles. */
export function BirthdayCake() {
  const candleMats = useMemo(
    () => [
      new MeshPhysicalMaterial({ color: '#f6a9bb', roughness: 0.4, clearcoat: 0.6 }),
      new MeshPhysicalMaterial({ color: '#fff2e2', roughness: 0.4, clearcoat: 0.6 }),
    ],
    [],
  );
  const top = TIERS[1].y + TIERS[1].height;
  const cream = materials.cream();
  const gold = materials.gold();

  return (
    <group>
      {/* Stand */}
      <mesh material={gold} position={[0, PLATE_Y + 0.035, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.55, 1.5, 0.07, 64]} />
      </mesh>
      <mesh material={gold} position={[0, PLATE_Y - 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.55, 0.7, 40]} />
      </mesh>

      {TIERS.map((t, i) => (
        <group key={i}>
          <mesh material={cream} position={[0, t.y + t.height / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[t.radius, t.radius, t.height, 72]} />
          </mesh>
          {/* Gold satin band */}
          <mesh material={gold} position={[0, t.y + t.height * 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[t.radius + 0.008, 0.028, 10, 96]} />
          </mesh>
        </group>
      ))}
      <Pearls />

      <RoseRing radius={1.0} y={TIERS[0].y + TIERS[0].height} count={11} size={0.34} tilt={0.35} />
      <RoseRing radius={0.66} y={top} count={7} size={0.26} tilt={0.55} variant="red" />
      <RoseRing radius={1.38} y={0.07} count={14} size={0.3} tilt={0.9} />

      {Array.from({ length: CANDLE_COUNT }, (_, i) => {
        const a = (i / CANDLE_COUNT) * Math.PI * 2 + 0.2;
        const r = i === 0 ? 0 : CANDLE_RING * 0.6;
        const x = i === 0 ? 0 : Math.cos(a) * r;
        const z = i === 0 ? 0 : Math.sin(a) * r;
        const h = i === 0 ? CANDLE_HEIGHT * 1.15 : CANDLE_HEIGHT;
        return (
          <group key={i} position={[x, top, z]}>
            <mesh material={candleMats[i % 2]} position={[0, h / 2, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, h, 14]} />
            </mesh>
            <CakeFlame position={[0, h + 0.01, 0]} size={0.42} threshold={(OUT_ORDER[i] / CANDLE_COUNT) * 0.88} />
          </group>
        );
      })}
    </group>
  );
}
