/**
 * Layout of the memory constellation: five golden stars, one per chapter,
 * that rise over the hills and settle on the outline of a heart. Pure maths,
 * so the shape can be tested without a browser.
 */
import { heartPoint } from './geometry/heart';
import type { Vec3 } from './world';

export interface Point {
  x: number;
  y: number;
}

/** Far beyond the secret room, where nothing but the sky is in view. */
export const CONSTELLATION_CAMERA: Vec3 = [0, 0, -420];
/** Distance from the camera to the heart, and how far up she has to look. */
export const CONSTELLATION_DISTANCE = 10;
export const CONSTELLATION_PITCH = 0.3;

const TAU = Math.PI * 2;
/**
 * Where each chapter's star sits on the heart curve, clockwise from the left
 * lobe: left lobe, right lobe, right side, tip, left side.
 */
export const STAR_ANGLES = [-0.9, 0.9, 1.95, Math.PI, TAU - 1.95] as const;
/** Small stars between each pair of chapters; they make straight lines read as a heart. */
const BETWEEN = [3, 2, 2, 2, 3] as const;

export const STAR_HOMES: readonly Point[] = STAR_ANGLES.map((t) => {
  const p = heartPoint(t);
  return { x: p.x, y: p.y };
});

export interface PathPoint extends Point {
  /** Chapter index if this is one of the five golden stars, else null. */
  star: number | null;
  /** Position along the whole outline, 0..1. */
  at: number;
}

/** The closed outline, from the first chapter's star all the way round and back to it. */
export function buildPath(): readonly PathPoint[] {
  const raw = STAR_ANGLES.flatMap((from, i) => {
    const to = i + 1 < STAR_ANGLES.length ? STAR_ANGLES[i + 1] : STAR_ANGLES[0] + TAU;
    const steps = BETWEEN[i] + 1;
    return Array.from({ length: steps }, (_, k) => {
      const p = heartPoint(from + ((to - from) * k) / steps);
      return { x: p.x, y: p.y, star: k === 0 ? i : null };
    });
  });
  const closed = [...raw, { ...raw[0] }];
  const lengths = closed.map((p, i) => (i === 0 ? 0 : Math.hypot(p.x - closed[i - 1].x, p.y - closed[i - 1].y)));
  const total = lengths.reduce((a, b) => a + b, 0);
  return closed.map((p, i) => ({ ...p, at: lengths.slice(0, i + 1).reduce((a, b) => a + b, 0) / total }));
}

/** Where a star first appears: in a low arc above the hills, in chapter order. */
export function starBirthplace(index: number): Point {
  const across = (index / (STAR_ANGLES.length - 1)) * 2 - 1;
  return { x: across * 0.95, y: -0.55 + (1 - across * across) * 0.34 };
}

/** A star's position on its way from the hills (0) to the heart (1), along a gentle curve. */
export function starPosition(index: number, gather: number): Point {
  const from = starBirthplace(index);
  const to = STAR_HOMES[index];
  const bow = Math.sin(gather * Math.PI) * 0.22;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return {
    x: from.x + dx * gather - (dy / length) * bow,
    y: from.y + dy * gather + (dx / length) * bow,
  };
}

/** Staggers a shared 0..1 beat so star `index` moves a little after the one before it. */
export function staggered(beat: number, index: number, spread = 0.4): number {
  const start = (index / (STAR_ANGLES.length - 1)) * spread;
  return Math.min(1, Math.max(0, (beat - start) / (1 - spread)));
}

/** Buttons pinned over the stars and the heart's centre by the 3D scene. */
export const constellationButtons: { stars: Map<number, HTMLButtonElement>; centre: HTMLElement | null } = {
  stars: new Map(),
  centre: null,
};
