'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import {
  AdditiveBlending,
  Color,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Shape,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three';
import { getGlowTexture, getPaperTexture } from '@/lib/textures';
import { experience } from '@/lib/store';
import { materials } from './materials';

export const FRAME_W = 1.7;
export const FRAME_H = 2.12;
const PHOTO = 1.5;
const PHOTO_Y = 0.2;

function roundedRect(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

let edgeGeometry: ExtrudeGeometry | null = null;
function getEdgeGeometry(): ExtrudeGeometry {
  if (!edgeGeometry) {
    const outer = roundedRect(FRAME_W + 0.07, FRAME_H + 0.07, 0.05);
    outer.holes.push(roundedRect(FRAME_W - 0.005, FRAME_H - 0.005, 0.03));
    edgeGeometry = new ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
    edgeGeometry.translate(0, 0, -0.025);
  }
  return edgeGeometry;
}

/** Crops a texture to a square ("object-fit: cover"). */
function coverSquare(texture: Texture): void {
  const img = texture.image as { width?: number; height?: number } | undefined;
  const w = img?.width ?? 1;
  const h = img?.height ?? 1;
  const aspect = w / h;
  if (aspect > 1) {
    texture.repeat.set(1 / aspect, 1);
    texture.offset.set((1 - 1 / aspect) / 2, 0);
  } else {
    texture.repeat.set(1, aspect);
    texture.offset.set(0, (1 - aspect) / 2);
  }
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
}

interface FloatingPhotoFrameProps {
  texture: Texture;
  position: Vector3;
  faceTarget: Vector3;
  date?: string;
  title?: string;
  /** Returns how much this frame is in focus (0..1). */
  getFocus?: () => number;
  scale?: number;
  tilt?: number;
  seed?: number;
}

/** Polaroid-style memory with rose-gold edge, glass cover and glowing date. */
export function FloatingPhotoFrame({
  texture, position, faceTarget, date, title, getFocus, scale = 1, tilt = 0, seed = 0,
}: FloatingPhotoFrameProps) {
  const group = useRef<Group>(null);
  const inner = useRef<Group>(null);

  const mats = useMemo(() => {
    coverSquare(texture);
    const photo = new MeshBasicMaterial({ map: texture, toneMapped: true, color: new Color(0.92, 0.9, 0.9) });
    const paper = new MeshPhysicalMaterial({ map: getPaperTexture(), color: '#e9dccd', roughness: 0.8, sheen: 0.3, sheenColor: new Color('#fff2e6') });
    const halo = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#ffb46a', transparent: true, opacity: 0,
      blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const glass = new MeshPhysicalMaterial({
      // Satin rather than mirror glass: a sharp highlight lands on faces as a white dot.
      color: '#ffffff', roughness: 0.5, transparent: true, opacity: 0.07, clearcoat: 0.5, clearcoatRoughness: 0.55, depthWrite: false,
    });
    return { photo, paper, halo, glass };
  }, [texture]);

  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  useEffect(() => {
    group.current?.lookAt(faceTarget);
  }, [faceTarget]);

  useFrame((state) => {
    const t = state.clock.elapsedTime * experience.motion;
    const focus = getFocus ? getFocus() : 0;
    if (inner.current) {
      inner.current.position.y = Math.sin(t * 0.7 + seed) * 0.08;
      inner.current.rotation.z = tilt * (1 - focus * 0.8) + Math.sin(t * 0.5 + seed) * 0.02;
      inner.current.rotation.y = Math.sin(t * 0.4 + seed * 2) * 0.05 * (1 - focus);
      inner.current.scale.setScalar(scale * (1 + focus * 0.05));
    }
    mats.halo.opacity = 0.06 + focus * 0.22;
    mats.photo.color.setScalar(0.78 + focus * 0.22);
  });

  return (
    <group ref={group} position={position}>
      <group ref={inner}>
        <mesh material={mats.halo} position={[0, 0, -0.12]} scale={[FRAME_W * 2.6, FRAME_H * 2.2, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        <RoundedBox args={[FRAME_W, FRAME_H, 0.035]} radius={0.015} smoothness={2} material={mats.paper} castShadow />
        <mesh geometry={getEdgeGeometry()} material={materials.roseGold()} />
        <mesh material={mats.photo} position={[0, PHOTO_Y, 0.019]}>
          <planeGeometry args={[PHOTO, PHOTO]} />
        </mesh>
        <mesh material={mats.glass} position={[0, 0, 0.03]}>
          <planeGeometry args={[FRAME_W, FRAME_H]} />
        </mesh>
        {title && (
          <Text
            font="/fonts/dancing-script-600.woff"
            fontSize={0.15}
            color="#4a1d2c"
            position={[0, -0.8, 0.032]}
            anchorX="center"
            anchorY="middle"
            maxWidth={FRAME_W - 0.2}
          >
            {title}
          </Text>
        )}
        {date && (
          <Text
            font="/fonts/inter-500.woff"
            fontSize={0.085}
            letterSpacing={0.22}
            color="#ffd08a"
            position={[0, -FRAME_H / 2 - 0.2, 0.02]}
            anchorX="center"
            anchorY="middle"
            material-toneMapped={false}
          >
            {date.toUpperCase()}
          </Text>
        )}
      </group>
    </group>
  );
}
