import { Shape, Vector2 } from 'three';

/** Vertical offset that centres the classic heart curve on y = 0. */
const CENTER_Y = 0.16;

/** Classic parametric heart, normalised to roughly x ∈ [-1, 1], y ∈ [-0.9, 0.9]. */
export function heartPoint(t: number, scale = 1): Vector2 {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return new Vector2((x / 16) * scale, (y / 16 + CENTER_Y) * scale);
}

export function heartOutline(scale = 1, segments = 128): Vector2[] {
  const pts: Vector2[] = [];
  for (let i = 0; i < segments; i++) pts.push(heartPoint((i / segments) * Math.PI * 2, scale));
  return pts;
}

export function createHeartShape(scale = 1, segments = 128): Shape {
  return new Shape(heartOutline(scale, segments));
}

/**
 * One half of the heart (right for side = 1, left for side = -1), closed
 * along the vertical centre line, so the lock can split open.
 */
export function halfHeartOutline(side: 1 | -1, scale = 1, segments = 64): Vector2[] {
  const pts: Vector2[] = [];
  for (let i = 0; i <= segments; i++) {
    const p = heartPoint((i / segments) * Math.PI, scale);
    pts.push(new Vector2(p.x * side, p.y));
  }
  return pts;
}

export function createHalfHeartShape(side: 1 | -1, scale = 1, segments = 64): Shape {
  return new Shape(halfHeartOutline(side, scale, segments));
}

export function createKeyholeShape(size = 1): Shape {
  const s = new Shape();
  const r = 0.11 * size;
  s.moveTo(-0.05 * size, -0.02 * size);
  s.lineTo(-0.085 * size, -0.3 * size);
  s.lineTo(0.085 * size, -0.3 * size);
  s.lineTo(0.05 * size, -0.02 * size);
  s.absarc(0, 0.06 * size, r, -Math.PI * 0.32, Math.PI * 1.32, false);
  return s;
}
