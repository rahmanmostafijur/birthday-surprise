'use client';

import { useMemo } from 'react';
import { Text } from '@react-three/drei';
import { Color, ExtrudeGeometry, MeshPhysicalMaterial, Shape } from 'three';
import { createHeartShape } from '@/lib/geometry/heart';
import { splitTrailingHeart } from '@/lib/text';
import { materials } from './materials';

export const CARD_W = 2.3;
export const CARD_H = 1.42;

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

let shared: {
  body: ExtrudeGeometry;
  border: ExtrudeGeometry;
  heart: ExtrudeGeometry;
  glass: MeshPhysicalMaterial;
  paper: MeshPhysicalMaterial;
  heartMat: MeshPhysicalMaterial;
} | null = null;

function getShared() {
  if (shared) return shared;
  const body = new ExtrudeGeometry(roundedRect(CARD_W, CARD_H, 0.14), {
    depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 10,
  });
  body.translate(0, 0, -0.02);
  const ring = roundedRect(CARD_W - 0.12, CARD_H - 0.12, 0.1);
  ring.holes.push(roundedRect(CARD_W - 0.15, CARD_H - 0.15, 0.085));
  const border = new ExtrudeGeometry(ring, { depth: 0.006, bevelEnabled: false, curveSegments: 10 });
  const heart = new ExtrudeGeometry(createHeartShape(0.075, 48), {
    depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 4,
  });
  const glass = new MeshPhysicalMaterial({
    color: '#fff1ec', transmission: 1, roughness: 0.32, thickness: 0.15, ior: 1.4,
    clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.3, transparent: true, opacity: 0.95,
  });
  const paper = new MeshPhysicalMaterial({
    color: '#f8e6d2', roughness: 0.7, sheen: 0.4, sheenColor: new Color('#ffe7d0'),
    emissive: new Color('#ffcb83'), emissiveIntensity: 0.08,
  });
  const heartMat = new MeshPhysicalMaterial({
    color: '#c8102e', roughness: 0.2, clearcoat: 1, emissive: new Color('#6a0010'), emissiveIntensity: 0.6,
  });
  shared = { body, border, heart, glass, paper, heartMat };
  return shared;
}

interface GlassLoveCardProps {
  message: string;
  featured?: boolean;
}

/** A frosted glass card (or, for the featured note, a cream paper card). */
export function GlassLoveCard({ message, featured = false }: GlassLoveCardProps) {
  const s = getShared();
  const { text, hasHeart } = useMemo(() => splitTrailingHeart(message), [message]);

  return (
    <group>
      <mesh geometry={s.body} material={featured ? s.paper : s.glass} castShadow />
      <mesh geometry={s.border} material={materials.gold()} position={[0, 0, 0.038]} />
      <Text
        font="/fonts/dancing-script-600.woff"
        fontSize={featured ? 0.2 : 0.17}
        lineHeight={1.15}
        maxWidth={CARD_W - 0.5}
        textAlign="center"
        anchorX="center"
        anchorY="middle"
        color={featured ? '#5a1a2c' : '#fff3e6'}
        position={[0, hasHeart ? 0.08 : 0, 0.05]}
        outlineWidth={featured ? 0 : 0.004}
        outlineColor="#5a2a3a"
        outlineOpacity={0.35}
      >
        {text}
      </Text>
      {hasHeart && (
        <mesh geometry={s.heart} material={s.heartMat} position={[0, -0.36, 0.04]} />
      )}
    </group>
  );
}
