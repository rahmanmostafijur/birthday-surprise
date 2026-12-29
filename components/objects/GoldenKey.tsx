'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  BoxGeometry,
} from 'three';
import { createHeartShape } from '@/lib/geometry/heart';
import { getGlowTexture } from '@/lib/textures';
import { keyStore, type KeyId } from '@/lib/keys';
import { keyAnchors } from '@/lib/keyRegistry';
import { experience } from '@/lib/store';
import { materials } from './materials';

/* A key about one unit tall: heart-shaped bow at the top, shaft and teeth below. */

interface KeyGeometry {
  bow: ExtrudeGeometry;
  collar: CylinderGeometry;
  shaft: CylinderGeometry;
  tooth: BoxGeometry;
  tip: SphereGeometry;
}

let shared: KeyGeometry | null = null;

function getKeyGeometry(): KeyGeometry {
  if (shared) return shared;
  const outer = createHeartShape(0.3, 72);
  outer.holes.push(createHeartShape(0.17, 72));
  const bow = new ExtrudeGeometry(outer, {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.02, bevelSegments: 4, curveSegments: 24,
  });
  bow.translate(0, 0.34, -0.025);
  bow.computeVertexNormals();
  shared = {
    bow,
    collar: new CylinderGeometry(0.052, 0.052, 0.07, 24),
    shaft: new CylinderGeometry(0.03, 0.03, 0.72, 16),
    tooth: new BoxGeometry(1, 1, 1),
    tip: new SphereGeometry(0.036, 16, 12),
  };
  return shared;
}

/** Creates a polished gold material for one key (its glow is animated). */
export function createKeyMaterial(): MeshPhysicalMaterial {
  const m = materials.gold().clone() as MeshPhysicalMaterial;
  m.emissive = new Color('#ff9d3c');
  m.emissiveIntensity = 0.25;
  m.roughness = 0.16;
  return m;
}

interface GoldenKeyModelProps {
  material: MeshPhysicalMaterial;
  children?: ReactNode;
}

/** The key mesh itself, with the bow's centre near y = 0.34. */
export function GoldenKeyModel({ material, children }: GoldenKeyModelProps) {
  const g = getKeyGeometry();
  return (
    <group>
      <mesh geometry={g.bow} material={material} castShadow />
      <mesh geometry={g.collar} material={material} position={[0, 0.06, 0]} />
      <mesh geometry={g.shaft} material={material} position={[0, -0.31, 0]} castShadow />
      <mesh geometry={g.tooth} material={material} position={[0.075, -0.6, 0]} scale={[0.15, 0.06, 0.04]} />
      <mesh geometry={g.tooth} material={material} position={[0.055, -0.48, 0]} scale={[0.11, 0.05, 0.04]} />
      <mesh geometry={g.tip} material={material} position={[0, -0.67, 0]} />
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
  const sparks = useRef<Points>(null);
  const collectedAt = useRef<number | null>(null);
  const phase = useMemo(() => Math.random() * 10, []);

  const res = useMemo(() => {
    const material = createKeyMaterial();
    const glintMat = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#ffd8a0', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const sparkMat = new PointsMaterial({
      size: 0.06, map: getGlowTexture(), color: '#ffd08a', transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    return { material, glintMat, sparkMat, ...buildSparks() };
  }, []);

  useEffect(() => () => {
    res.material.dispose();
    res.glintMat.dispose();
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
      res.material.emissiveIntensity = 0.25 + shine * 1.2 + hover * 1.4;
      res.glintMat.opacity = shine * 0.7 + hover * 0.6;
      glint.current?.scale.setScalar(0.9 + shine * 0.5 + hover * 0.4);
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
    glint.current?.scale.setScalar(1 + a * 3);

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
        <mesh ref={glint} material={res.glintMat} position={[0, 0.3, 0.06]}>
          <planeGeometry args={[1.1, 1.1]} />
        </mesh>
        <GoldenKeyModel material={res.material} />
      </group>
      <points ref={sparks} geometry={res.geometry} material={res.sparkMat} visible={false} frustumCulled={false} />
    </group>
  );
}
