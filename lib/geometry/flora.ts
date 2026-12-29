import { BufferAttribute, BufferGeometry, Matrix4, Shape, ShapeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Teardrop petal outline, base at the origin, tip toward +y (height ≈ 1). */
function petalShape(width = 0.62, height = 1): Shape {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(width * 0.55, height * 0.12, width * 0.72, height * 0.72, width * 0.18, height * 0.98);
  s.quadraticCurveTo(0, height * 1.04, -width * 0.18, height * 0.98);
  s.bezierCurveTo(-width * 0.72, height * 0.72, -width * 0.55, height * 0.12, 0, 0);
  return s;
}

/**
 * Cupped petal: edges and tip curl toward +z so the concave side faces +z.
 * `cup` controls how deep the cup is, `curl` how far the tip rolls back.
 */
export function createPetalGeometry(cup = 0.55, curl = 0.18, segments = 10): BufferGeometry {
  const geo = new ShapeGeometry(petalShape(), segments);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = cup * x * x * 1.6 - curl * Math.pow(Math.max(0, y - 0.55), 2) * 3 + 0.05 * Math.sin(y * 3.1);
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A loose floating petal, centred on its own origin for tumbling. */
export function createFloatingPetalGeometry(): BufferGeometry {
  const geo = createPetalGeometry(0.7, 0.1, 8);
  geo.translate(0, -0.5, 0);
  return geo;
}

/** One ring of petals, from the tight bud outward. Lengths are in rose units (radius ≈ 0.5). */
interface PetalRing {
  count: number;
  /** Petal radius at its foot and at its widest. */
  foot: number;
  belly: number;
  height: number;
  lift: number;
  /** Half the angle a petal wraps around the bud, in radians. */
  wrap: number;
  /** How far the lip rolls outward. */
  roll: number;
}

const ROSE_RINGS: readonly PetalRing[] = [
  { count: 2, foot: 0.02, belly: 0.055, height: 0.33, lift: 0.19, wrap: 1.75, roll: 0 },
  { count: 3, foot: 0.04, belly: 0.12, height: 0.36, lift: 0.15, wrap: 1.3, roll: 0.02 },
  { count: 4, foot: 0.06, belly: 0.2, height: 0.38, lift: 0.1, wrap: 1.05, roll: 0.06 },
  { count: 5, foot: 0.07, belly: 0.3, height: 0.36, lift: 0.05, wrap: 0.86, roll: 0.13 },
  { count: 5, foot: 0.08, belly: 0.41, height: 0.29, lift: 0, wrap: 0.82, roll: 0.19 },
];
/** Turn between rings, so no petal sits exactly behind another. */
const RING_TWIST = 0.83;

/** Writes one cupped, rolled petal wrapped around the rose's axis. */
function buildRosePetal(ring: PetalRing, layer: number, angle: number, nu: number, nv: number): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const lip = Math.max(0, v - 0.62) / 0.38;
    const spread = ring.wrap * (0.5 + 0.5 * Math.sin(Math.min(1, v * 1.5) * Math.PI * 0.5)) * (1 - 0.3 * v ** 5);
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      // The top edge is rounded, with the faint point of a real petal in the middle.
      const h = ring.height * (1 - 0.24 * u * u * u * u - 0.05 * Math.abs(u));
      const theta = angle + u * spread;
      const r = ring.foot + (ring.belly - ring.foot) * Math.pow(Math.sin(v * Math.PI * 0.5), 0.85)
        + ring.roll * lip * lip * (1 - 0.35 * u * u) + u * 0.018;
      const y = ring.lift + v * h - ring.roll * 0.7 * lip * lip * lip;
      position.push(Math.sin(theta) * r, y, Math.cos(theta) * r);
      // Light is lost between petals: dark at the foot, brightest along the lip.
      const depth = 0.16 + 0.84 * Math.pow(v, 1.5);
      const shade = depth * (0.62 + layer * 0.38) + lip * 0.16;
      color.push(shade, shade * (0.92 + lip * 0.1), shade * (0.92 + lip * 0.1));
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        index.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * A garden rose: a tight spiral bud opening into wide petals with rolled
 * lips. Vertex colours shade the folds, so materials must use them. Base at
 * y = 0, overall radius ≈ 0.5, height ≈ 0.52.
 */
export function createRoseGeometry(detail: 'high' | 'low' = 'high'): BufferGeometry {
  const [nu, nv] = detail === 'high' ? [6, 6] : [4, 5];
  const parts = ROSE_RINGS.flatMap((ring, r) =>
    Array.from({ length: ring.count }, (_, i) =>
      buildRosePetal(ring, r / (ROSE_RINGS.length - 1), (i / ring.count) * Math.PI * 2 + r * RING_TWIST, nu, nv)),
  );
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) throw new Error('Failed to build rose geometry');
  return merged;
}

/** Petal tilt from upright and length, per ring, for a floating lotus light. */
const LOTUS_RINGS = [
  { count: 5, tilt: 0.42, size: 0.62 },
  { count: 8, tilt: 0.85, size: 0.8 },
  { count: 8, tilt: 1.22, size: 0.92 },
] as const;

/** An open lotus lit from within: warm at the heart, blush at the petal tips. */
export function createLotusGeometry(): BufferGeometry {
  const base = createPetalGeometry(0.55, -0.12, 4).toNonIndexed();
  const count = base.attributes.position.count;
  const color = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = Math.min(1, Math.max(0, base.attributes.position.getY(i)));
    const heat = (1 - y) ** 1.6;
    color.set([0.42 + heat * 2.2, 0.16 + heat * 1.25, 0.18 + heat * 0.42], i * 3);
  }
  base.setAttribute('color', new BufferAttribute(color, 3));
  const m = new Matrix4();
  const parts = LOTUS_RINGS.flatMap((ring, r) =>
    Array.from({ length: ring.count }, (_, i) => {
      const angle = (i / ring.count) * Math.PI * 2 + r * 0.4;
      m.makeRotationY(angle).multiply(new Matrix4().makeRotationX(ring.tilt)).scale(new Vector3(ring.size * 0.8, ring.size, ring.size));
      return base.clone().applyMatrix4(m);
    }),
  );
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  base.dispose();
  if (!merged) throw new Error('Failed to build lotus geometry');
  return merged;
}

/** Elongated leaf, base at origin pointing +y. */
export function createLeafGeometry(): BufferGeometry {
  const geo = new ShapeGeometry(petalShape(0.5, 1.25), 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.abs(x) * 0.25 - y * y * 0.12);
  }
  geo.computeVertexNormals();
  return geo;
}
