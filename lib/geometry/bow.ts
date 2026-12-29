import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ACROSS = 4;
const UP = new Vector3(0, 1, 0);

/** A satin strip that follows `path` (t from 0 to 1), `width(t)` wide along `side`. */
function strip(path: (t: number) => Vector3, side: Vector3, width: (t: number) => number, along = 36): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const p = path(t);
    for (let j = 0; j <= ACROSS; j++) {
      const v = j / ACROSS - 0.5;
      const q = p.clone().addScaledVector(side, v * width(t));
      position.push(q.x, q.y, q.z);
      if (i < along && j < ACROSS) {
        const a = i * (ACROSS + 1) + j;
        index.push(a, a + 1, a + ACROSS + 1, a + ACROSS + 1, a + 1, a + ACROSS + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A ribbon loop that leaves the knot, rounds over and comes back to it. */
function loop(angle: number, length: number, lift: number, width: number): BufferGeometry {
  const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const side = new Vector3().crossVectors(out, UP);
  const opening = 0.72;
  return strip((t) => {
    const phi = opening * (1 - 2 * t);
    const r = length * Math.max(0, Math.cos((phi * Math.PI) / (2 * opening))) ** 0.8;
    const tilt = phi + lift;
    return out.clone().multiplyScalar(Math.cos(tilt) * r).setY(Math.sin(tilt) * r);
  }, side, (t) => width * (0.3 + 0.7 * Math.max(0, Math.sin(Math.PI * t)) ** 0.7));
}

/** A loose end that runs from the knot and falls over the edge of the lid. */
function tail(angle: number, length: number, width: number): BufferGeometry {
  const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const side = new Vector3().crossVectors(out, UP);
  return strip(
    (t) => out.clone().multiplyScalar(length * t).setY(0.02 + Math.sin(t * Math.PI * 1.6) * 0.045 * (1 - t * 0.4)),
    side,
    (t) => width * (0.35 + 0.65 * Math.min(1, t * 3)),
  );
}

/** A full bow: four generous loops, two smaller ones on top, and two tails. */
export function createBowGeometry(): BufferGeometry {
  const parts = [
    loop(0.35, 0.44, 0.42, 0.2), loop(Math.PI - 0.35, 0.44, 0.42, 0.2),
    loop(-0.55, 0.4, 0.4, 0.19), loop(Math.PI + 0.55, 0.4, 0.4, 0.19),
    loop(1.45, 0.3, 0.85, 0.16), loop(-1.6, 0.3, 0.85, 0.16),
    tail(0.95, 0.56, 0.14), tail(Math.PI - 0.8, 0.54, 0.14),
  ];
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}
