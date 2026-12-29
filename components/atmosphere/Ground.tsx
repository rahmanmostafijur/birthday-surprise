'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { InstancedMesh, LatheGeometry, Mesh, Object3D, Vector2, Vector3 } from 'three';
import { experience } from '@/lib/store';
import { getFloorFadeTexture } from '@/lib/textures';
import { materials } from '@/components/objects/materials';

interface FloorProps {
  position?: [number, number, number];
  size?: number;
  /** Dissolve the far edge into the sky (off for floors enclosed by walls). */
  fadeEdge?: boolean;
}

/**
 * A dissolving floor skips the depth buffer, or its invisible edge would slice
 * floating lights in half.
 * Drawn before every other see-through object, so glows and petals land on top of it.
 */
const FLOOR_RENDER_ORDER = -5;

/** True when the object and every ancestor are visible. */
function isShown(object: Object3D | null): boolean {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

/**
 * Floors on screen, and the one allowed to mirror. Each mirror re-renders the
 * whole scene, so while two chapters overlap only the floor nearest the camera
 * reflects. The margin keeps the choice from flickering at the hand-off.
 */
const shownFloors = new Set<Mesh>();
let mirrorOwner: Mesh | null = null;
const HANDOFF_MARGIN = 3;
const floorPos = new Vector3();

function distanceTo(floor: Mesh, camera: Vector3): number {
  return floor.getWorldPosition(floorPos).distanceTo(camera);
}

function pickMirrorOwner(camera: Vector3): Mesh | null {
  const current = mirrorOwner && shownFloors.has(mirrorOwner) ? mirrorOwner : null;
  let best = current;
  let bestDistance = current ? distanceTo(current, camera) - HANDOFF_MARGIN : Infinity;
  for (const floor of shownFloors) {
    const d = distanceTo(floor, camera);
    if (d < bestDistance) {
      best = floor;
      bestDistance = d;
    }
  }
  return best;
}

/**
 * Polished dark marble floor; mirror reflections on capable devices.
 * The mirror re-renders the whole scene every frame even when its chapter is
 * hidden, so it is mounted only while it is the nearest floor on screen.
 */
export function Floor({ position = [0, 0, 0], size = 90, fadeEdge = true }: FloorProps) {
  const alphaMap = fadeEdge ? getFloorFadeTexture() : null;
  const high = experience.quality === 'high';
  const mesh = useRef<Mesh>(null);
  const mirroredRef = useRef(high);
  const [mirrored, setMirrored] = useState(high);

  useEffect(() => {
    const self = mesh.current;
    return () => {
      if (!self) return;
      shownFloors.delete(self);
      if (mirrorOwner === self) mirrorOwner = null;
    };
  }, []);

  useFrame(({ camera }) => {
    const self = mesh.current;
    if (!high || !self) return;
    if (isShown(self.parent)) shownFloors.add(self);
    else shownFloors.delete(self);
    mirrorOwner = pickMirrorOwner(camera.position);
    const want = mirrorOwner === self;
    if (want === mirroredRef.current) return;
    mirroredRef.current = want;
    setMirrored(want);
  });

  return (
    <mesh ref={mesh} position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={FLOOR_RENDER_ORDER} receiveShadow>
      <planeGeometry args={[size, size]} />
      {mirrored ? (
        <MeshReflectorMaterial
          blur={[320, 90]}
          resolution={512}
          mixBlur={1}
          mixStrength={1.6}
          roughness={0.75}
          depthScale={0.9}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.3}
          color="#1a0f1d"
          metalness={0.55}
          mirror={0.55}
          transparent={fadeEdge}
          depthWrite={!fadeEdge}
          alphaMap={alphaMap}
        />
      ) : (
        <meshStandardMaterial color="#1c1020" roughness={0.52} metalness={0.4} transparent={fadeEdge} depthWrite={!fadeEdge} alphaMap={alphaMap} />
      )}
    </mesh>
  );
}

function columnProfile(): Vector2[] {
  const pts: [number, number][] = [
    [0, 0], [0.62, 0], [0.62, 0.18], [0.52, 0.24], [0.5, 0.36], [0.42, 0.42],
    [0.38, 0.5], [0.36, 5.3], [0.42, 5.4], [0.5, 5.55], [0.6, 5.7], [0.66, 5.82], [0.66, 5.95], [0, 5.95],
  ];
  return pts.map(([x, y]) => new Vector2(x, y));
}

function balusterProfile(): Vector2[] {
  const pts: [number, number][] = [
    [0, 0], [0.11, 0], [0.11, 0.06], [0.07, 0.1], [0.06, 0.2], [0.12, 0.38], [0.13, 0.48],
    [0.08, 0.62], [0.05, 0.74], [0.07, 0.8], [0.1, 0.84], [0.1, 0.9], [0, 0.9],
  ];
  return pts.map(([x, y]) => new Vector2(x, y));
}

interface ColumnProps {
  position: [number, number, number];
  scale?: number;
}

/** Classical marble column. */
export function Column({ position, scale = 1 }: ColumnProps) {
  const geometry = useMemo(() => new LatheGeometry(columnProfile(), 40), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={materials.marble()} position={position} scale={scale} castShadow receiveShadow />;
}

interface BalustradeProps {
  position: [number, number, number];
  width: number;
  rotationY?: number;
}

/** Marble railing with turned balusters (instanced). */
export function Balustrade({ position, width, rotationY = 0 }: BalustradeProps) {
  const ref = useRef<InstancedMesh>(null);
  const count = Math.floor(width / 0.34);
  const geometry = useMemo(() => new LatheGeometry(balusterProfile(), 16), []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new Object3D();
    for (let i = 0; i < count; i++) {
      d.position.set(-width / 2 + (i + 0.5) * (width / count), 0.12, 0);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, [count, width]);

  const marble = materials.marble();
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh material={marble} position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[width, 0.12, 0.42]} />
      </mesh>
      <instancedMesh ref={ref} args={[geometry, marble, count]} castShadow />
      <mesh material={marble} position={[0, 1.08, 0]} castShadow>
        <boxGeometry args={[width, 0.12, 0.46]} />
      </mesh>
    </group>
  );
}
