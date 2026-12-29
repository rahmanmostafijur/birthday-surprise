'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  CatmullRomCurve3,
  InstancedMesh,
  LatheGeometry,
  MeshPhysicalMaterial,
  Object3D,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { CakeFlame } from './Candle';
import { RoseRing } from './RoseCluster';
import { UNMIRRORED_LAYER } from '@/lib/layers';
import { materials } from './materials';

interface Tier {
  radius: number;
  height: number;
  y: number;
}

const TIERS: Tier[] = [
  { radius: 1.2, height: 0.82, y: 0.07 },
  { radius: 0.8, height: 0.62, y: 0.89 },
];
const TOP = TIERS[1].y + TIERS[1].height;
const CANDLE_COUNT = 7;
const CANDLE_RING = 0.3;
const CANDLE_HEIGHT = 0.4;
const CANDLE_RADIUS = 0.032;
/** Order in which the candles go out (index → turn), so it feels natural, not sequential. */
const OUT_ORDER = [6, 2, 4, 0, 5, 1, 3];

/* ───────────── Geometry ───────────── */

/** A tier of fondant: square at the base, with a softly rounded shoulder on top. */
function tierGeometry({ radius, height }: Tier): LatheGeometry {
  const round = 0.07;
  const profile = [new Vector2(0, 0), new Vector2(radius, 0), new Vector2(radius, height - round)];
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 0.5;
    profile.push(new Vector2(radius - round + Math.cos(a) * round, height - round + Math.sin(a) * round));
  }
  profile.push(new Vector2(0, height));
  return new LatheGeometry(profile, 96);
}

/** Golden glaze poured over the top tier, running down in uneven drops. */
function glazeGeometry({ radius, height }: Tier): LatheGeometry {
  const rows = 12;
  const skin = 0.014;
  const profile = [new Vector2(0, height + skin), new Vector2(radius - 0.09, height + skin), new Vector2(radius - 0.03, height)];
  const first = profile.length;
  for (let i = 0; i <= rows; i++) profile.push(new Vector2(radius, -i / rows));
  const g = new LatheGeometry(profile, 168);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const row = (i % profile.length) - first;
    if (row < 0) continue;
    const t = row / rows;
    const angle = Math.atan2(pos.getZ(i), pos.getX(i));
    const drop = Math.abs(Math.sin(angle * 8.5 + Math.sin(angle * 3) * 0.7));
    const length = 0.07 + 0.2 * drop ** 5 * (0.62 + 0.38 * Math.sin(angle * 5 + 1));
    // Each run swells slightly before it stops, as thick icing does.
    const swell = skin + 0.014 * drop ** 5 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.75);
    const r = radius + (t >= 1 ? -0.004 : swell);
    pos.setXYZ(i, Math.cos(angle) * r, height - 0.035 - t * length, Math.sin(angle) * r);
  }
  g.computeVertexNormals();
  return g;
}

const SWAGS = 9;

/** One loop of piped icing hanging between two points on the lower tier. */
function swagGeometry(radius: number, y: number, sag: number): TubeGeometry {
  const half = Math.PI / SWAGS;
  const points = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const a = (t * 2 - 1) * half;
    return new Vector3(Math.sin(a) * (radius + 0.012), y - Math.sin(t * Math.PI) * sag, Math.cos(a) * (radius + 0.012));
  });
  return new TubeGeometry(new CatmullRomCurve3(points), 28, 0.02, 7, false);
}

/** Thin gold thread wound around a candle. */
function spiralGeometry(height: number): TubeGeometry {
  const turns = 4;
  const points = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2 * turns;
    return new Vector3(Math.cos(a) * CANDLE_RADIUS, (i / 48) * height * 0.94, Math.sin(a) * CANDLE_RADIUS);
  });
  return new TubeGeometry(new CatmullRomCurve3(points), 96, 0.006, 5, false);
}

/* ───────────── Piping ───────────── */

interface Bead {
  angle: number;
  radius: number;
  y: number;
  scale: readonly [number, number, number];
}

const ring = (n: number, radius: number, y: number, scale: Bead['scale'], offset = 0): Bead[] =>
  Array.from({ length: n }, (_, i) => ({ angle: (i / n) * Math.PI * 2 + offset, radius, y, scale }));

const SHELL = [0.052, 0.046, 0.05] as const;
const PEARL = [0.024, 0.024, 0.024] as const;
const DROP = [0.036, 0.036, 0.036] as const;
const SWAG_Y = TIERS[0].y + TIERS[0].height * 0.78;

const ICING: Bead[] = [
  ...ring(86, TIERS[0].radius + 0.02, TIERS[0].y + 0.035, SHELL),
  ...ring(58, TIERS[1].radius + 0.02, TIERS[1].y + 0.035, SHELL),
];
const PEARLS: Bead[] = [
  ...ring(SWAGS, TIERS[0].radius + 0.022, SWAG_Y, DROP, Math.PI / SWAGS),
  ...ring(108, TIERS[0].radius + 0.012, TIERS[0].y + 0.17, PEARL),
  ...ring(72, TIERS[1].radius + 0.012, TIERS[1].y + 0.15, PEARL),
];

function Beads({ beads, material }: { beads: Bead[]; material: Material }) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => new SphereGeometry(1, 14, 10), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    beads.forEach((b, i) => {
      d.position.set(Math.sin(b.angle) * b.radius, b.y, Math.cos(b.angle) * b.radius);
      d.rotation.set(0, b.angle, 0);
      d.scale.set(...b.scale);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [beads]);
  return <instancedMesh layers={UNMIRRORED_LAYER} ref={ref} args={[geometry, material, beads.length]} castShadow receiveShadow />;
}

function CakeCandles() {
  const candle = useMemo(() => new MeshPhysicalMaterial({ color: '#fff4e6', roughness: 0.38, clearcoat: 0.5 }), []);
  const spiral = useMemo(() => spiralGeometry(CANDLE_HEIGHT), []);
  useEffect(() => () => {
    candle.dispose();
    spiral.dispose();
  }, [candle, spiral]);

  return Array.from({ length: CANDLE_COUNT }, (_, i) => {
    const centre = i === 0;
    const a = (i / (CANDLE_COUNT - 1)) * Math.PI * 2 + 0.2;
    const r = centre ? 0 : CANDLE_RING;
    const stretch = centre ? 1.2 : 1;
    return (
      <group key={i} position={[Math.cos(a) * r, TOP, Math.sin(a) * r]}>
        <group scale={[1, stretch, 1]}>
          <mesh material={candle} position={[0, CANDLE_HEIGHT / 2, 0]} castShadow>
            <cylinderGeometry args={[CANDLE_RADIUS, CANDLE_RADIUS, CANDLE_HEIGHT, 18]} />
          </mesh>
          <mesh geometry={spiral} material={materials.gold()} />
        </group>
        <mesh material={materials.wick()} position={[0, CANDLE_HEIGHT * stretch + 0.015, 0]}>
          <cylinderGeometry args={[0.004, 0.005, 0.05, 6]} />
        </mesh>
        <CakeFlame
          position={[0, CANDLE_HEIGHT * stretch + 0.02, 0]}
          size={0.62}
          threshold={(OUT_ORDER[i] / CANDLE_COUNT) * 0.88}
        />
      </group>
    );
  });
}

/** Two tiers of ivory fondant with piped swags, a golden glaze, sugar roses and lit candles. */
export function BirthdayCake() {
  const geo = useMemo(() => ({
    lower: tierGeometry(TIERS[0]),
    upper: tierGeometry(TIERS[1]),
    glaze: glazeGeometry(TIERS[1]),
    swag: swagGeometry(TIERS[0].radius, SWAG_Y - TIERS[0].y, 0.17),
    swagThin: swagGeometry(TIERS[0].radius, SWAG_Y - TIERS[0].y, 0.255),
  }), []);
  useEffect(() => () => Object.values(geo).forEach((g: BufferGeometry) => g.dispose()), [geo]);

  const cream = materials.cream();
  const gold = materials.gold();

  return (
    <group>
      {/* Stand */}
      <mesh material={gold} position={[0, 0.035, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.55, 1.5, 0.07, 96]} />
      </mesh>
      <mesh material={gold} position={[0, -0.35, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.55, 0.7, 48]} />
      </mesh>

      <mesh geometry={geo.lower} material={cream} position={[0, TIERS[0].y, 0]} castShadow receiveShadow />
      <mesh geometry={geo.upper} material={cream} position={[0, TIERS[1].y, 0]} castShadow receiveShadow />
      <mesh geometry={geo.glaze} material={gold} position={[0, TIERS[1].y, 0]} castShadow />
      {Array.from({ length: SWAGS }, (_, i) => (
        <group key={i} position={[0, TIERS[0].y, 0]} rotation={[0, (i / SWAGS) * Math.PI * 2, 0]}>
          <mesh layers={UNMIRRORED_LAYER} geometry={geo.swag} material={cream} castShadow />
          <mesh layers={UNMIRRORED_LAYER} geometry={geo.swagThin} material={gold} scale={[1.002, 1, 1.002]} />
        </group>
      ))}
      <Beads beads={ICING} material={cream} />
      <Beads beads={PEARLS} material={materials.pearl()} />

      <RoseRing radius={1.0} y={TIERS[0].y + TIERS[0].height - 0.03} count={11} size={0.36} tilt={0.35} />
      <RoseRing radius={0.62} y={TOP - 0.03} count={9} size={0.25} tilt={0.55} variant="red" />
      <RoseRing radius={1.4} y={0.05} count={14} size={0.32} tilt={0.9} />

      <CakeCandles />
    </group>
  );
}
