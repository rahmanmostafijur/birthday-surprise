'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { createHalfHeartShape, createKeyholeGeometry, createKeyholeRim, heartOutline } from '@/lib/geometry/heart';
import { getFiligreeTexture, getGlowTexture, getKeyholeTexture } from '@/lib/textures';
import { easeInOutCubic, easeOutCubic } from '@/lib/timeline';
import { experience } from '@/lib/store';
import { materials } from './materials';

/** Half-width of the heart door. */
export const DOOR_SCALE = 2.2;
const LEAF_DEPTH = 0.14;
/** Keyhole position on the door, relative to the door's centre. */
export const KEYHOLE: [number, number, number] = [0, -0.38, LEAF_DEPTH / 2 + 0.06];
const KEYHOLE_SIZE = 1.25;
const OPEN_ANGLE = 1.75;
const SUNK = -4.4;

function remapUVs(geo: BufferGeometry, scale: number): void {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) / scale + 1) / 2;
    uv[i * 2 + 1] = (pos.getY(i) / scale + 1) / 2;
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
}

function buildLeaf(side: 1 | -1) {
  const s = DOOR_SCALE * 0.97;
  const body = new ExtrudeGeometry(createHalfHeartShape(side, s, 72), {
    depth: LEAF_DEPTH, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 4, curveSegments: 48,
  });
  body.translate(0, 0, -LEAF_DEPTH / 2);
  body.computeVertexNormals();
  const panel = new ShapeGeometry(createHalfHeartShape(side, s * 0.84, 72));
  remapUVs(panel, s * 0.84);
  return { body, panel };
}

/** A dark velvet wall with a heart-shaped doorway cut out of it. */
function buildWall(): ShapeGeometry {
  const w = 34;
  const h = 18;
  const wall = new Shape();
  wall.moveTo(-w / 2, -h / 2);
  wall.lineTo(w / 2, -h / 2);
  wall.lineTo(w / 2, h / 2);
  wall.lineTo(-w / 2, h / 2);
  wall.lineTo(-w / 2, -h / 2);
  wall.holes.push(new Shape(heartOutline(DOOR_SCALE * 1.02, 128)));
  return new ShapeGeometry(wall, 24);
}

/**
 * The entrance to the secret chapter: a glowing heart-shaped door that rises
 * out of the floor, takes the combined golden key, and swings open to flood
 * the darkness with light. Driven entirely by `experience.secret`.
 */
export function HeartDoor() {
  const rise = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const keyhole = useRef<Mesh>(null);
  const flood = useRef<Mesh>(null);
  const seal = useRef<Mesh>(null);

  const geo = useMemo(() => {
    const rimPts = heartOutline(DOOR_SCALE * 1.0, 160).map((p) => new Vector3(p.x, p.y, 0));
    return {
      L: buildLeaf(-1),
      R: buildLeaf(1),
      rim: new TubeGeometry(new CatmullRomCurve3(rimPts, true), 320, 0.11, 12, true),
      wall: buildWall(),
      seal: new ShapeGeometry(new Shape(heartOutline(DOOR_SCALE * 1.04, 128)), 24),
      keyhole: createKeyholeGeometry(KEYHOLE_SIZE),
      keyholeRim: createKeyholeRim(KEYHOLE_SIZE),
    };
  }, []);

  const mats = useMemo(() => {
    const rim = materials.gold().clone() as MeshPhysicalMaterial;
    const leaf = materials.roseGold().clone() as MeshPhysicalMaterial;
    const panel = new MeshStandardMaterial({
      map: getFiligreeTexture(), emissiveMap: getFiligreeTexture(), emissive: new Color('#ffb86b'),
      emissiveIntensity: 0.4, metalness: 0.55, roughness: 0.38,
    });
    const keyholeMat = new MeshBasicMaterial({ map: getKeyholeTexture(), color: new Color('#fff0d8'), toneMapped: false });
    const floodMat = new MeshBasicMaterial({
      map: getGlowTexture(), color: new Color('#fff1cf').multiplyScalar(2.2), transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const wall = new MeshStandardMaterial({ color: '#1d0c1c', roughness: 0.85, metalness: 0.05 });
    return { rim, leaf, panel, keyholeMat, floodMat, wall };
  }, []);

  useEffect(() => () => {
    [geo.L, geo.R].forEach((h) => Object.values(h).forEach((g) => g.dispose()));
    geo.rim.dispose();
    geo.wall.dispose();
    geo.seal.dispose();
    geo.keyhole.dispose();
    geo.keyholeRim.dispose();
    Object.values(mats).forEach((m) => m.dispose());
  }, [geo, mats]);

  useFrame((state) => {
    const s = experience.secret;
    const t = state.clock.elapsedTime;
    const up = easeOutCubic(s.door);
    const open = easeInOutCubic(s.open);
    if (rise.current) {
      rise.current.position.y = (1 - up) * SUNK;
      // Hidden until it starts rising (it would otherwise peek above the floor);
      // always shown while the chapter is inactive so the precompile covers it.
      rise.current.visible = !s.active || s.door > 0.001;
    }
    // The doorway stays sealed in darkness until the leaves begin to swing.
    if (seal.current) seal.current.visible = s.open <= 0.001;
    if (left.current) left.current.rotation.y = open * OPEN_ANGLE;
    if (right.current) right.current.rotation.y = -open * OPEN_ANGLE;
    mats.rim.emissiveIntensity = 0.2 + up * (0.7 + Math.sin(t * 2.2) * 0.15) + s.insert * 0.8;
    mats.panel.emissiveIntensity = 0.4 + up * 0.8 + s.insert * 1.2;
    mats.keyholeMat.color.setRGB(1, 0.92, 0.78).multiplyScalar(1.2 + up * 2 + s.insert * 5 + Math.sin(t * 3) * 0.3);
    if (keyhole.current) keyhole.current.visible = open < 0.08;
    if (flood.current) {
      const light = Math.min(1, open * 1.3 + s.flood);
      flood.current.visible = light > 0.01;
      mats.floodMat.opacity = light;
      flood.current.scale.setScalar(5 + open * 6 + s.flood * 26);
    }
  });

  return (
    <group>
      <mesh geometry={geo.wall} material={mats.wall} position={[0, 0, -0.05]} receiveShadow />
      <mesh ref={seal} geometry={geo.seal} material={mats.wall} position={[0, 0, -0.3]} />
      <mesh ref={flood} material={mats.floodMat} position={[0, 0.2, -1.2]} visible={false}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={rise} position={[0, SUNK, 0]}>
        <mesh geometry={geo.rim} material={mats.rim} castShadow />
        {([['L', left, -1], ['R', right, 1]] as const).map(([k, ref, side]) => (
          <group key={k} ref={ref} position={[side * DOOR_SCALE * 0.97, 0, 0]}>
            <group position={[-side * DOOR_SCALE * 0.97, 0, 0]}>
              <mesh geometry={geo[k].body} material={mats.leaf} castShadow />
              <mesh geometry={geo[k].panel} material={mats.panel} position={[0, 0, LEAF_DEPTH / 2 + 0.045]} />
            </group>
          </group>
        ))}
        <mesh ref={keyhole} geometry={geo.keyhole} material={mats.keyholeMat} position={KEYHOLE}>
          <mesh geometry={geo.keyholeRim} material={mats.rim} />
        </mesh>
      </group>
    </group>
  );
}
