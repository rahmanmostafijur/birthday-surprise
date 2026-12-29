import { BufferAttribute, type BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Shape, TubeGeometry, Vector2, Vector3 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** Edges sharper than this (radians) stay sharp: the cleft and the tip. */
const CREASE_ANGLE = 0.7;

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

/** The keyhole's face, with UVs spanning its bounding box so it can carry a gradient. */
export function createKeyholeGeometry(size = 1): ExtrudeGeometry {
  const geometry = new ExtrudeGeometry(createKeyholeShape(size), { depth: 0.02, bevelEnabled: false });
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return geometry;
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - box.min.x) / (box.max.x - box.min.x);
    uv[i * 2 + 1] = (pos.getY(i) - box.min.y) / (box.max.y - box.min.y);
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  return geometry;
}

/** A slim raised collar that seats the keyhole in the metal around it. */
export function createKeyholeRim(size = 1, radius = 0.013): TubeGeometry {
  const points = createKeyholeShape(size).getSpacedPoints(80).slice(0, -1).map((p) => new Vector3(p.x, p.y, 0.02));
  return new TubeGeometry(new CatmullRomCurve3(points, true), 160, radius, 8, true);
}

/** A plump heart with rounded edges, for glass and glowing cores. */
export function createSolidHeart(scale: number, depth: number, bevel: number): BufferGeometry {
  const geometry = new ExtrudeGeometry(createHeartShape(scale, 128), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: 10,
    curveSegments: 64,
  });
  geometry.translate(0, 0, -depth / 2);
  // An extrusion is shaded triangle by triangle, which glass shows as blocky facets.
  return toCreasedNormals(geometry, CREASE_ANGLE);
}
