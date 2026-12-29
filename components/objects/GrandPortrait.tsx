'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import {
  AdditiveBlending,
  Color,
  ExtrudeGeometry,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Shape,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { getGlowTexture } from '@/lib/textures';
import { experience } from '@/lib/store';
import { materials } from './materials';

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

function ring(outerW: number, outerH: number, innerW: number, innerH: number, depth: number, bevel: number): ExtrudeGeometry {
  const shape = roundedRect(outerW, outerH, 0.08);
  shape.holes.push(roundedRect(innerW, innerH, 0.03));
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Crops a texture to the frame's aspect ratio ("object-fit: cover"). */
function cover(texture: Texture, aspect: number): void {
  const img = texture.image as { width?: number; height?: number } | undefined;
  const imgAspect = (img?.width ?? 1) / (img?.height ?? 1);
  if (imgAspect > aspect) {
    texture.repeat.set(aspect / imgAspect, 1);
    texture.offset.set((1 - aspect / imgAspect) / 2, 0);
  } else {
    texture.repeat.set(1, imgAspect / aspect);
    texture.offset.set(0, (1 - imgAspect / aspect) / 2);
  }
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
}

interface GrandPortraitProps {
  src: string;
  position: [number, number, number];
  width?: number;
  height?: number;
}

/** A large photograph in an ornate gold frame, glowing as the room comes alive. */
export function GrandPortrait({ src, position, width = 2.4, height = 3.0 }: GrandPortraitProps) {
  const texture = useTexture(src);
  const group = useRef<Group>(null);

  const res = useMemo(() => {
    cover(texture, width / height);
    return {
      outer: ring(width + 0.56, height + 0.56, width + 0.06, height + 0.06, 0.14, 0.05),
      lip: ring(width + 0.14, height + 0.14, width, height, 0.05, 0.012),
      photo: new MeshBasicMaterial({ map: texture, color: new Color(0.6, 0.58, 0.58) }),
      glass: new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5, transparent: true, opacity: 0.02, clearcoat: 0.5, clearcoatRoughness: 0.55, depthWrite: false }),
      halo: new MeshBasicMaterial({
        map: getGlowTexture(), color: '#ffb46a', transparent: true, opacity: 0.1,
        blending: AdditiveBlending, depthWrite: false, toneMapped: false,
      }),
    };
  }, [texture, width, height]);

  useEffect(() => () => {
    res.outer.dispose();
    res.lip.dispose();
    res.photo.dispose();
    res.glass.dispose();
    res.halo.dispose();
  }, [res]);

  useFrame((state) => {
    const room = experience.secret.room;
    const t = state.clock.elapsedTime * experience.motion;
    if (group.current) {
      group.current.position.y = position[1] + Math.sin(t * 0.6) * 0.05;
      group.current.rotation.y = Math.sin(t * 0.3) * 0.025;
    }
    res.photo.color.setScalar(0.55 + room * 0.45);
    res.halo.opacity = 0.08 + room * 0.32;
  });

  return (
    <group ref={group} position={position}>
      <mesh material={res.halo} position={[0, 0, -0.25]} scale={[width * 2.8, height * 2.3, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh geometry={res.outer} material={materials.gold()} castShadow />
      <mesh geometry={res.lip} material={materials.roseGold()} position={[0, 0, 0.02]} />
      <mesh material={res.photo} position={[0, 0, 0.0]}>
        <planeGeometry args={[width, height]} />
      </mesh>
      <mesh material={res.glass} position={[0, 0, 0.03]}>
        <planeGeometry args={[width, height]} />
      </mesh>
    </group>
  );
}
