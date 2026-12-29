'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  Points,
  PointsMaterial,
  Shape,
  TorusGeometry,
  Vector2,
} from 'three';
import { createHeartShape } from '@/lib/geometry/heart';
import { getGlintTexture } from '@/lib/ornaments';
import { getGlowTexture } from '@/lib/textures';
import { keyStore, type KeyId } from '@/lib/keys';
import { keyAnchors } from '@/lib/keyRegistry';
import { experience } from '@/lib/store';
import { materials } from './materials';

/* A key about one unit tall: heart-shaped bow at the top, shaft and teeth below. */

interface KeyGeometry {
  bow: ExtrudeGeometry;
  filigree: TorusGeometry;
  gem: ExtrudeGeometry;
  shaft: LatheGeometry;
  teeth: ExtrudeGeometry;
}

let shared: KeyGeometry | null = null;

/** Turned shaft: collar, rings and a slender stem, from the bow down to the tip. */
function shaftProfile(): Vector2[] {
  const pts: [number, number][] = [
    [0, -0.71], [0.03, -0.69], [0.04, -0.66], [0.026, -0.63], [0.026, -0.4], [0.042, -0.38], [0.042, -0.36],
    [0.026, -0.34], [0.024, -0.12], [0.046, -0.09], [0.058, -0.06], [0.046, -0.03], [0.03, -0.01], [0.03, 0.02],
    [0.064, 0.05], [0.064, 0.08], [0.03, 0.11], [0, 0.12],
  ];
  return pts.map(([x, y]) => new Vector2(x, y));
}

/** The bit: two notched teeth that suit an old lock. */
function teethShape(): Shape {
  const s = new Shape();
  const outline: [number, number][] = [
    [0, -0.42], [0.13, -0.42], [0.13, -0.47], [0.09, -0.47], [0.09, -0.51], [0.17, -0.51],
    [0.17, -0.57], [0.11, -0.57], [0.11, -0.6], [0.15, -0.6], [0.15, -0.65], [0, -0.65],
  ];
  outline.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function getKeyGeometry(): KeyGeometry {
  if (shared) return shared;
  const outer = createHeartShape(0.3, 72);
  outer.holes.push(createHeartShape(0.205, 72));
  const bow = new ExtrudeGeometry(outer, {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 4, curveSegments: 24,
  });
  bow.translate(0, 0.34, -0.025);
  bow.computeVertexNormals();
  const gem = new ExtrudeGeometry(createHeartShape(0.075, 28), {
    depth: 0.012, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.028, bevelSegments: 2, curveSegments: 10,
  });
  gem.translate(0, 0.35, -0.006);
  const teeth = new ExtrudeGeometry(teethShape(), {
    depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2,
  });
  teeth.translate(0, 0, -0.013);
  shared = { bow, filigree: new TorusGeometry(0.044, 0.011, 8, 24), gem, shaft: new LatheGeometry(shaftProfile(), 24), teeth };
  return shared;
}

/** Each key carries its own stone, so no two finds are alike. */
export const KEY_GEMS: Readonly<Record<KeyId, string>> = {
  intro: '#c4122f',
  reveal: '#ffb25e',
  story: '#f39ab0',
  reasons: '#8e1f4a',
  finale: '#fff0df',
};

/** Creates a polished gold material for one key (its glow is animated). */
export function createKeyMaterial(): MeshPhysicalMaterial {
  const m = materials.gold().clone() as MeshPhysicalMaterial;
  m.emissive = new Color('#ff9d3c');
  m.emissiveIntensity = 0.25;
  m.roughness = 0.16;
  return m;
}

const gemMaterials = new Map<string, MeshPhysicalMaterial>();

function getGemMaterial(color: string): MeshPhysicalMaterial {
  let m = gemMaterials.get(color);
  if (!m) {
    m = new MeshPhysicalMaterial({
      color, roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03,
      emissive: new Color(color), emissiveIntensity: 0.45, envMapIntensity: 2.2, flatShading: true,
    });
    gemMaterials.set(color, m);
  }
  return m;
}

/** Small rings that hold the stone inside the bow. */
const FILIGREE: [number, number][] = [[-0.118, 0.4], [0.118, 0.4], [0, 0.215]];

interface GoldenKeyModelProps {
  material: MeshPhysicalMaterial;
  gem?: string;
  children?: ReactNode;
}

/** The key mesh itself, with the bow's centre near y = 0.34. */
export function GoldenKeyModel({ material, gem = KEY_GEMS.intro, children }: GoldenKeyModelProps) {
  const g = getKeyGeometry();
  return (
    <group>
      <mesh geometry={g.bow} material={material} castShadow />
      {FILIGREE.map(([x, y]) => <mesh key={`${x}`} geometry={g.filigree} material={material} position={[x, y, 0]} />)}
      <mesh geometry={g.gem} material={getGemMaterial(gem)} />
      <mesh geometry={g.shaft} material={material} castShadow />
      <mesh geometry={g.teeth} material={material} castShadow />
      {children}
    </group>
  );
}

/* ───────────── Sparkle burst on collection ───────────── */

const SPARKS = 70;

function buildSparks(): { geometry: BufferGeometry; dirs: Float32Array } {
  const dirs = new Float32Array(SPARKS * 3);
  for (let i = 0; i < SPARKS; i++) {
    const a = Math.random() * Math.PI * 2;
    const z = Math.random() * 2 - 1;
    const r = Math.sqrt(1 - z * z);
    const s = 0.5 + Math.random() * 1.3;
    dirs.set([Math.cos(a) * r * s, Math.sin(a) * r * s + 0.3, z * s], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(SPARKS * 3), 3));
  return { geometry, dirs };
}

/** Reads the collected keys from the persistent store. */
export function useCollectedKeys(): readonly KeyId[] {
  return useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
}

const COLLECT_SECONDS = 1.6;
/** Tiny lights that circle an undiscovered key. */
const MOTES = 5;
const scratch = new Object3D();

function orbitMotes(mesh: InstancedMesh | null, t: number, hover: number): void {
  if (!mesh) return;
  for (let i = 0; i < MOTES; i++) {
    const a = t * (0.9 + i * 0.07) + (i / MOTES) * Math.PI * 2;
    const r = 0.52 - hover * 0.1;
    scratch.position.set(Math.cos(a) * r, -0.05 + Math.sin(a * 1.3 + i) * 0.42, Math.sin(a) * r);
    scratch.scale.setScalar(0.6 + 0.6 * Math.sin(t * 2 + i * 2) ** 2 + hover * 0.6);
    scratch.updateMatrix();
    mesh.setMatrixAt(i, scratch.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

interface HiddenKeyProps {
  id: KeyId;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

/**
 * A small golden key tucked into a chapter. It glints now and then, glows
 * when hovered or focused (via its DOM hotspot), and when collected spins
 * up in a burst of golden sparks before vanishing.
 */
export function HiddenKey({ id, position, rotation = [0, 0, 0], scale = 0.3 }: HiddenKeyProps) {
  const collected = useCollectedKeys().includes(id);
  const [gone, setGone] = useState(collected);
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const glint = useRef<Mesh>(null);
  const aura = useRef<Mesh>(null);
  const halo = useRef<InstancedMesh>(null);
  const sparks = useRef<Points>(null);
  const collectedAt = useRef<number | null>(null);
  const phase = useMemo(() => Math.random() * 10, []);

  const res = useMemo(() => {
    const material = createKeyMaterial();
    const glintMat = new MeshBasicMaterial({
      map: getGlintTexture(), color: '#ffe2b4', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const auraMat = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#e08a3a', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const sparkMat = new PointsMaterial({
      size: 0.075, map: getGlintTexture(), color: '#ffd08a', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    return { material, glintMat, auraMat, sparkMat, ...buildSparks() };
  }, []);

  useEffect(() => () => {
    res.material.dispose();
    res.glintMat.dispose();
    res.auraMat.dispose();
    res.sparkMat.dispose();
    res.geometry.dispose();
  }, [res]);

  useEffect(() => {
    const obj = root.current;
    if (!obj || gone) return undefined;
    keyAnchors.set(id, obj);
    return () => {
      if (keyAnchors.get(id) === obj) keyAnchors.delete(id);
    };
  }, [id, gone]);

  useFrame((state) => {
    const b = body.current;
    if (!b) return;
    const t = state.clock.elapsedTime;
    const m = experience.motion;
    if (collected && collectedAt.current === null) collectedAt.current = t;
    // The clock restarts after the canvas has been paused: treat the flourish as finished.
    if (collectedAt.current !== null && collectedAt.current > t) collectedAt.current = t - COLLECT_SECONDS;
    const hover = experience.keyHover === id ? 1 : 0;

    if (collectedAt.current === null) {
      b.position.y = Math.sin(t * 1.1 + phase) * 0.04 * m;
      b.rotation.y = Math.sin(t * 0.6 + phase) * 0.35 * m;
      // A brief glint every few seconds catches the eye without shouting.
      const cycle = (t + phase) % 4.5;
      const shine = cycle < 0.6 ? Math.sin((cycle / 0.6) * Math.PI) : 0;
      const breath = 0.5 + 0.5 * Math.sin(t * 1.6 + phase);
      res.material.emissiveIntensity = 0.3 + breath * 0.15 + shine * 1.1 + hover * 1.1;
      res.glintMat.opacity = shine + hover * 0.55;
      res.auraMat.opacity = 0.32 + breath * 0.14 + shine * 0.2 + hover * 0.35;
      if (glint.current) {
        glint.current.scale.setScalar(0.7 + shine * 1.1 + hover * 0.5);
        glint.current.rotation.z = shine * 0.5;
      }
      aura.current?.scale.setScalar(1.9 + breath * 0.2 + hover * 0.7);
      orbitMotes(halo.current, t * m + phase, hover);
      b.scale.setScalar(1 + hover * 0.15);
      return;
    }

    const a = Math.min(1, (t - collectedAt.current) / COLLECT_SECONDS);
    const lift = 1 - Math.pow(1 - a, 3);
    b.position.y = lift * 1.4;
    b.rotation.y += 0.25 + a * 0.5;
    b.scale.setScalar((1 + Math.sin(a * Math.PI) * 0.5) * (1 - Math.pow(a, 4)));
    res.material.emissiveIntensity = 1.5 + Math.sin(a * Math.PI) * 2.5;
    res.glintMat.opacity = Math.sin(a * Math.PI) * 1.1;
    res.auraMat.opacity = Math.sin(a * Math.PI) * 0.9;
    glint.current?.scale.setScalar(1 + a * 4);
    aura.current?.scale.setScalar(1.9 + a * 4);
    if (halo.current) halo.current.visible = false;

    const pts = sparks.current;
    if (pts) {
      pts.visible = true;
      const attr = res.geometry.attributes.position as BufferAttribute;
      const e = 1 - Math.pow(1 - a, 2);
      for (let i = 0; i < SPARKS; i++) {
        attr.setXYZ(i, res.dirs[i * 3] * e, res.dirs[i * 3 + 1] * e + lift * 1.2 - a * a * 0.4, res.dirs[i * 3 + 2] * e);
      }
      attr.needsUpdate = true;
      res.sparkMat.opacity = Math.sin(a * Math.PI);
    }
    if (a >= 1) setGone(true);
  });

  if (gone) return null;

  return (
    <group ref={root} position={position} rotation={rotation} scale={scale}>
      <group ref={body}>
        <Billboard position={[0, 0.2, 0]}>
          <mesh ref={aura} material={res.auraMat} position={[0, 0, -0.12]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
          <mesh ref={glint} material={res.glintMat} position={[0.1, 0.26, 0.14]}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        </Billboard>
        <GoldenKeyModel material={res.material} gem={KEY_GEMS[id]} />
      </group>
      <instancedMesh ref={halo} args={[undefined, materials.mote(), MOTES]} frustumCulled={false}>
        <sphereGeometry args={[0.018, 8, 6]} />
      </instancedMesh>
      <points ref={sparks} geometry={res.geometry} material={res.sparkMat} visible={false} frustumCulled={false} />
    </group>
  );
}
