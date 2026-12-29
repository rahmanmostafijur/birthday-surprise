'use client';

import { useMemo } from 'react';
import { Text } from '@react-three/drei';
import { Color, ExtrudeGeometry, MeshPhysicalMaterial, PlaneGeometry, Shape } from 'three';
import { createHeartShape } from '@/lib/geometry/heart';
import { getCardBackTexture, getCardFoilTexture } from '@/lib/ornaments';
import { splitTrailingHeart } from '@/lib/text';

export const CARD_W = 2.3;
export const CARD_H = 1.42;
const THICKNESS = 0.035;
const BEVEL = 0.012;
const FACE_Z = THICKNESS / 2 + BEVEL + 0.002;

function roundedRect(w: number, h: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

interface CardParts {
  body: ExtrudeGeometry;
  face: PlaneGeometry;
  heart: ExtrudeGeometry;
  lacquer: MeshPhysicalMaterial;
  paper: MeshPhysicalMaterial;
  edge: MeshPhysicalMaterial;
  foil: MeshPhysicalMaterial;
  backFoil: MeshPhysicalMaterial;
  heartMat: MeshPhysicalMaterial;
}

let shared: CardParts | null = null;

function getShared(): CardParts {
  if (shared) return shared;
  const body = new ExtrudeGeometry(roundedRect(CARD_W, CARD_H, 0.09), {
    depth: THICKNESS, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 10,
  });
  body.translate(0, 0, -THICKNESS / 2);
  const heart = new ExtrudeGeometry(createHeartShape(0.075, 48), {
    depth: 0.02, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 4,
  });
  const foil = new MeshPhysicalMaterial({
    color: '#ffd193', metalness: 1, roughness: 0.22, envMapIntensity: 2, transparent: true, depthWrite: false,
    alphaMap: getCardFoilTexture(), emissive: new Color('#a4602a'), emissiveIntensity: 0.4,
  });
  const backFoil = foil.clone();
  backFoil.alphaMap = getCardBackTexture();
  shared = {
    body,
    face: new PlaneGeometry(CARD_W, CARD_H),
    heart,
    foil,
    backFoil,
    // Deep lacquer with a satin bloom, like the lid of a jewellery box.
    lacquer: new MeshPhysicalMaterial({
      color: '#3a1330', roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.28, sheen: 1,
      sheenColor: new Color('#a8506e'), sheenRoughness: 0.5, emissive: new Color('#2a0c22'), emissiveIntensity: 0.55,
    }),
    paper: new MeshPhysicalMaterial({
      color: '#f8e6d2', roughness: 0.72, sheen: 0.4, sheenColor: new Color('#ffe7d0'),
      emissive: new Color('#f3d8b8'), emissiveIntensity: 0.5,
    }),
    edge: new MeshPhysicalMaterial({ color: '#f2c27a', metalness: 1, roughness: 0.2, envMapIntensity: 1.8 }),
    heartMat: new MeshPhysicalMaterial({
      color: '#c8102e', roughness: 0.2, clearcoat: 1, emissive: new Color('#6a0010'), emissiveIntensity: 0.6,
    }),
  };
  return shared;
}

interface LoveNoteProps {
  message: string;
  featured?: boolean;
}

/** A gilt-edged note: lacquered plum, or cream paper for the featured one. */
export function LoveNote({ message, featured = false }: LoveNoteProps) {
  const s = getShared();
  const { text, hasHeart } = useMemo(() => splitTrailingHeart(message), [message]);

  return (
    <group>
      <mesh geometry={s.body} material={[featured ? s.paper : s.lacquer, s.edge]} castShadow />
      <mesh geometry={s.face} material={s.foil} position={[0, 0, FACE_Z]} />
      <mesh geometry={s.face} material={s.backFoil} position={[0, 0, -FACE_Z]} rotation={[0, Math.PI, 0]} />
      <Text
        font="/fonts/dancing-script-600.woff"
        fontSize={featured ? 0.21 : 0.205}
        lineHeight={1.15}
        maxWidth={CARD_W - 0.62}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
        color={featured ? '#5a1a2c' : '#ffeedd'}
        position={[0, hasHeart ? 0.09 : 0, FACE_Z + 0.006]}
      >
        {text}
      </Text>
      {hasHeart && <mesh geometry={s.heart} material={s.heartMat} position={[0, -0.34, FACE_Z]} />}
    </group>
  );
}
