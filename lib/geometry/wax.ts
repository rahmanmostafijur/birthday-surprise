import { LatheGeometry, Vector2 } from 'three';

const SIDES = 36;
const RINGS = 14;
/** The hottest wax: a rounded lip around a shallow pool. */
const LIP = 0.1;
const POOL_DEPTH = 0.22;

/** Cheap repeatable wobble around the candle, 0..1. */
const wobble = (angle: number, seed: number): number =>
  0.5 + 0.25 * Math.sin(angle * 3 + seed) + 0.25 * Math.sin(angle * 7 + seed * 2.3);

/**
 * A burned-down pillar candle: soft rounded lip, a melted pool around the wick
 * and a few runs of wax down its side. Base at y = 0. The texture's v runs
 * from the foot (0) to the pool (1).
 */
export function createWaxGeometry(radius: number, height: number, seed = 0): LatheGeometry {
  const profile: Vector2[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;
    profile.push(new Vector2(radius * (1.03 - 0.03 * t), t * (height - radius * LIP)));
  }
  profile.push(
    new Vector2(radius * 0.965, height - radius * LIP * 0.25),
    new Vector2(radius * 0.88, height),
    new Vector2(radius * 0.76, height - radius * LIP * 0.4),
    new Vector2(radius * 0.6, height - radius * POOL_DEPTH),
    new Vector2(0, height - radius * POOL_DEPTH),
  );
  const g = new LatheGeometry(profile, SIDES);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < radius * 0.7) continue;
    const y = pos.getY(i);
    const n = wobble(Math.atan2(z, x), seed);
    // A run of wax reaches further down where the wobble is strongest.
    const reach = height * (0.12 + 0.62 * n * n * n);
    const below = (height - y) / reach;
    const run = below < 1 ? n * n * 0.13 * (1 - below ** 6) : 0;
    const k = 1 + run;
    pos.setXYZ(i, x * k, y - (y > height - radius * LIP * 1.1 ? (1 - n) * radius * 0.12 : 0), z * k);
  }
  g.computeVertexNormals();
  return g;
}
