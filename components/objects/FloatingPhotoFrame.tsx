'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import {
  AdditiveBlending,
  Color,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Path,
  Shape,
  ShapeGeometry,
  Texture,
  Vector3,
  type BufferGeometry,
} from 'three';
import { createHeartShape } from '@/lib/geometry/heart';
import { getGlowTexture, getPaperTexture } from '@/lib/textures';
import { experience } from '@/lib/store';
import { RoseSpray } from './RoseCluster';
import { materials } from './materials';
import { coverTexture, createPhotoMaterial } from './photoMaterial';

export const FRAME_W = 2.06;
export const FRAME_H = 2.06;
/** Opening of the mat, and the print that sits a little behind it. */
const OPENING = 1.5;
const PRINT = 1.56;
const MAT = 1.84;
const PLATE_Y = -FRAME_H / 2 + 0.06;
/** Seconds a photograph takes to develop once it comes into focus. */
const DEVELOP_SECONDS = 1.5;
const DEVELOP_AT = 0.12;

function rect<T extends Shape | Path>(path: T, w: number, h: number, r: number): T {
  const x = -w / 2;
  const y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

function moulding(outer: number, inner: number, depth: number, bevel: number, z: number): ExtrudeGeometry {
  const shape = rect(new Shape(), outer, outer, 0.03);
  shape.holes.push(rect(new Path(), inner, inner, 0.015));
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 6 });
  g.translate(0, 0, z);
  return g;
}

interface FrameParts {
  outer: BufferGeometry;
  groove: BufferGeometry;
  lip: BufferGeometry;
  mat: BufferGeometry;
  fillet: BufferGeometry;
  back: BufferGeometry;
  crest: BufferGeometry;
  plate: BufferGeometry;
}

let parts: FrameParts | null = null;

/** One set of mouldings, shared by every frame for the life of the page. */
function getParts(): FrameParts {
  if (parts) return parts;
  const mat = rect(new Shape(), MAT, MAT, 0.01);
  mat.holes.push(rect(new Path(), OPENING, OPENING, 0.006));
  const crest = createHeartShape(0.26, 64);
  crest.holes.push(createHeartShape(0.215, 64));
  parts = {
    outer: moulding(FRAME_W - 0.06, 1.9, 0.06, 0.03, -0.02),
    groove: moulding(1.9, 1.86, 0.03, 0.008, -0.01),
    lip: moulding(1.86, 1.8, 0.02, 0.012, 0.006),
    mat: new ShapeGeometry(mat),
    fillet: moulding(OPENING + 0.05, OPENING + 0.022, 0.004, 0.004, 0.012),
    back: new ExtrudeGeometry(rect(new Shape(), FRAME_W - 0.05, FRAME_H - 0.05, 0.03), { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.07),
    crest: new ExtrudeGeometry(crest, { depth: 0.006, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }).translate(0, 0, -0.084),
    plate: new ExtrudeGeometry(rect(new Shape(), 0.62, 0.1, 0.03), { depth: 0.01, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }).translate(0, 0, 0.058),
  };
  return parts;
}

let matBoard: MeshPhysicalMaterial | null = null;
const getMatBoard = (): MeshPhysicalMaterial => (matBoard ??= new MeshPhysicalMaterial({
  map: getPaperTexture(), color: '#efe2d2', roughness: 0.86, sheen: 0.3, sheenColor: new Color('#fff2e6'),
}));

interface FloatingPhotoFrameProps {
  texture: Texture;
  position: Vector3;
  faceTarget: Vector3;
  /** Engraved on the brass plate, e.g. "Chapter I". */
  date?: string;
  /** Returns how much this frame is in focus (0..1). Without it the frame is scenery. */
  getFocus?: () => number;
  /** 0..1: how far it has stepped into view. Chapters still to come wait their turn. */
  getPresence?: () => number;
  scale?: number;
  tilt?: number;
  seed?: number;
  /** Roses tucked into the lower corner, on the side given by `roseSide`. */
  roses?: number;
  roseSide?: 1 | -1;
}

/** A photograph behind a cream mat, in a stepped gold frame with a velvet back. */
export function FloatingPhotoFrame({
  texture, position, faceTarget, date, getFocus, getPresence, scale = 1, tilt = 0, seed = 0, roses = 0, roseSide = 1,
}: FloatingPhotoFrameProps) {
  const group = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const p = getParts();

  const res = useMemo(() => {
    coverTexture(texture, 1);
    const halo = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#c97b3e', transparent: true, opacity: 0,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    return { photo: createPhotoMaterial(texture), halo };
  }, [texture]);

  useEffect(() => () => {
    res.photo.material.dispose();
    res.halo.dispose();
  }, [res]);

  useEffect(() => {
    group.current?.lookAt(faceTarget);
  }, [faceTarget]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime * experience.motion;
    const focus = getFocus ? getFocus() : 0;
    if (inner.current) {
      inner.current.position.y = Math.sin(t * 0.7 + seed) * 0.07;
      inner.current.rotation.z = tilt * (1 - focus * 0.8) + Math.sin(t * 0.5 + seed) * 0.015;
      inner.current.rotation.x = Math.sin(t * 0.45 + seed * 1.3) * 0.025;
      inner.current.rotation.y = Math.sin(t * 0.4 + seed * 2) * 0.05;
      const presence = getPresence ? getPresence() : 1;
      inner.current.visible = presence > 0.01;
      inner.current.scale.setScalar(scale * (1 + focus * 0.04) * Math.max(0.01, presence));
    }
    const { reveal, material } = res.photo;
    if (!getFocus) reveal.value = 1;
    else if (focus > DEVELOP_AT || reveal.value > 0) {
      reveal.value = experience.motion < 1 ? 1 : Math.min(1, reveal.value + delta / DEVELOP_SECONDS);
    }
    res.halo.opacity = 0.1 + focus * 0.28;
    material.color.setScalar(0.62 + focus * 0.36);
  });

  return (
    <group ref={group} position={position}>
      <group ref={inner}>
        <mesh material={res.halo} position={[0, 0, -0.3]} scale={[FRAME_W * 2.7, FRAME_H * 2.4, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <mesh geometry={p.back} material={materials.velvet()} />
        <mesh geometry={p.crest} material={materials.gold()} />
        <mesh material={res.photo.material} position={[0, 0, -0.03]}>
          <planeGeometry args={[PRINT, PRINT]} />
        </mesh>
        <mesh geometry={p.mat} material={getMatBoard()} position={[0, 0, 0.008]} receiveShadow />
        <mesh geometry={p.fillet} material={materials.gold()} />
        <mesh geometry={p.lip} material={materials.roseGold()} />
        <mesh geometry={p.groove} material={materials.velvet()} />
        <mesh geometry={p.outer} material={materials.gold()} castShadow />
        {date && (
          <>
            <mesh geometry={p.plate} material={materials.champagne()} position={[0, PLATE_Y, 0]} />
            <Text
              font="/fonts/playfair-display-600.woff"
              fontSize={0.052}
              letterSpacing={0.2}
              color="#4a1d2c"
              position={[0, PLATE_Y, 0.08]}
              anchorX="center"
              anchorY="middle"
            >
              {date.toUpperCase()}
            </Text>
          </>
        )}
        {roses > 0 && (
          <group position={[roseSide * (FRAME_W / 2 - 0.16), -FRAME_H / 2 + 0.16, 0.09]} scale={[roseSide, 1, 1]}>
            <RoseSpray count={roses} />
          </group>
        )}
      </group>
    </group>
  );
}
