import { BufferGeometry, Matrix4, Shape, ShapeGeometry } from 'three';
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

/**
 * A full rose head built from spirally arranged cupped petals (golden-angle
 * phyllotaxis). Base at y = 0, overall radius ≈ 0.5, height ≈ 0.55.
 */
export function createRoseGeometry(petals = 17): BufferGeometry {
  const base = createPetalGeometry(0.75, 0.32, 8);
  const parts: BufferGeometry[] = [];
  const m = new Matrix4();
  const ry = new Matrix4();
  const rx = new Matrix4();
  const sc = new Matrix4();
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < petals; i++) {
    const layer = i / (petals - 1);
    const angle = i * golden;
    const radius = 0.02 + layer * 0.2;
    const tilt = 0.08 + Math.pow(layer, 1.35) * 1.15;
    const scale = 0.24 + layer * 0.3;
    const lift = 0.2 * (1 - layer);

    sc.makeScale(scale * 1.05, scale, scale);
    rx.makeRotationX(-tilt);
    ry.makeRotationY(angle + Math.PI);
    m.makeTranslation(Math.sin(angle) * radius, lift, Math.cos(angle) * radius)
      .multiply(ry)
      .multiply(rx)
      .multiply(sc);
    parts.push(base.clone().applyMatrix4(m));
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  base.dispose();
  if (!merged) throw new Error('Failed to build rose geometry');
  merged.computeVertexNormals();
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
