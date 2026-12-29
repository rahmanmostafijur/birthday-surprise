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
  Points,
  PointsMaterial,
  ShapeGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { createHalfHeartShape, createKeyholeGeometry, createKeyholeRim, halfHeartOutline } from '@/lib/geometry/heart';
import { getFiligreeTexture, getGlowTexture, getKeyholeTexture } from '@/lib/textures';
import { BEATS, beat, easeInOutCubic, easeOutCubic } from '@/lib/timeline';
import { experience } from '@/lib/store';
import { gate, gateRefs } from '@/lib/gate';
import { materials } from './materials';

const SCALE = 1.75;
const DEPTH = 0.36;
const BEVEL = 0.1;
const FRONT_Z = DEPTH / 2 + BEVEL;
const PANEL_SCALE = 0.84;
const KEYHOLE_COLOR = new Color('#fff0d8');
const KEYHOLE_SIZE = 1.15;

/** UVs that map heart space (-1..1 × panel scale) onto the filigree texture. */
function remapPanelUVs(geo: BufferGeometry, scale: number): void {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) / scale + 1) / 2;
    uv[i * 2 + 1] = (pos.getY(i) / scale + 1) / 2;
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
}

function buildHalf(side: 1 | -1) {
  const body = new ExtrudeGeometry(createHalfHeartShape(side, SCALE, 72), {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: 0.08,
    bevelSegments: 6,
    curveSegments: 48,
  });
  body.translate(0, 0, -DEPTH / 2);
  body.computeVertexNormals();

  const panel = new ShapeGeometry(createHalfHeartShape(side, SCALE * PANEL_SCALE, 72));
  remapPanelUVs(panel, SCALE * PANEL_SCALE);

  const rimPts = halfHeartOutline(side, SCALE * 0.925, 60).map((p) => new Vector3(p.x, p.y, 0));
  const rim = new TubeGeometry(new CatmullRomCurve3(rimPts), 120, 0.035, 8, false);
  return { body, panel, rim };
}

function buildRing(count: number): BufferGeometry {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const gold = new Color('#ffd08a');
  const rose = new Color('#ff9fb0');
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.05 + (Math.random() - 0.5) * 0.35 * Math.random();
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.sin(a) * r;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
    const c = Math.random() < 0.85 ? gold : rose;
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

export function GoldenHeartLock() {
  const root = useRef<Group>(null);
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const shackle = useRef<Group>(null);
  const aura = useRef<Mesh>(null);
  const core = useRef<Mesh>(null);
  const ring = useRef<Points>(null);
  const ringGroup = useRef<Group>(null);
  const keyhole = useRef<Mesh>(null);

  const parts = useMemo(() => {
    const L = buildHalf(-1);
    const R = buildHalf(1);
    const shackleArc = new TorusGeometry(0.62, 0.085, 20, 64, Math.PI);
    const keyholeGeo = createKeyholeGeometry(KEYHOLE_SIZE);
    const keyholeRim = createKeyholeRim(KEYHOLE_SIZE);
    const ringGeo = buildRing(experience.quality === 'high' ? 900 : 420);
    return { L, R, shackleArc, keyholeGeo, keyholeRim, ringGeo };
  }, []);

  const mats = useMemo(() => {
    const gold = materials.gold().clone() as MeshPhysicalMaterial;
    const panel = new MeshStandardMaterial({
      map: getFiligreeTexture(),
      emissiveMap: getFiligreeTexture(),
      emissive: new Color('#ffb86b'),
      emissiveIntensity: 0.35,
      metalness: 0.55,
      roughness: 0.38,
    });
    const keyholeMat = new MeshBasicMaterial({ map: getKeyholeTexture(), color: KEYHOLE_COLOR.clone(), toneMapped: false });
    const auraMat = new MeshBasicMaterial({
      map: getGlowTexture(), color: '#ffb35c', transparent: true, opacity: 0.4,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const coreMat = new MeshBasicMaterial({
      map: getGlowTexture(), color: new Color('#fff1cf').multiplyScalar(3), transparent: true, opacity: 0,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false,
    });
    const ringMat = new PointsMaterial({
      size: 0.05, map: getGlowTexture(), vertexColors: true, transparent: true, opacity: 0.9,
      depthWrite: false, blending: AdditiveBlending, toneMapped: false, sizeAttenuation: true,
    });
    return { gold, panel, keyholeMat, auraMat, coreMat, ringMat };
  }, []);

  useEffect(() => {
    const hole = keyhole.current;
    gateRefs.keyhole = hole;
    return () => {
      if (gateRefs.keyhole === hole) gateRefs.keyhole = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      [parts.L, parts.R].forEach((h) => Object.values(h).forEach((g) => g.dispose()));
      parts.shackleArc.dispose();
      parts.keyholeGeo.dispose();
      parts.keyholeRim.dispose();
      parts.ringGeo.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [parts, mats]);

  useFrame((state, delta) => {
    const p = experience.progress;
    const t = state.clock.elapsedTime;
    const motion = experience.motion;
    const glow = beat(p, BEATS.heartGlow);
    const open = easeInOutCubic(beat(p, BEATS.shackleOpen));
    const split = easeInOutCubic(beat(p, BEATS.heartSplit));
    const burst = easeOutCubic(beat(p, BEATS.burst));
    // Landing gate: the keyhole brightens as the key nears it and flares as it turns.
    const turned = gate.insert > 0.5 ? Math.sin(((gate.insert - 0.5) / 0.5) * Math.PI) : 0;
    const unlocked = gate.phase === 'open' ? 1 : 0;
    const keyLight = (gate.near ? 1.6 : 0) + turned * 4 + unlocked * 1.2;

    if (root.current) {
      root.current.scale.setScalar(1 + turned * 0.035);
      root.current.position.y = 0.2 + Math.sin(t * 0.8) * 0.07 * motion;
      root.current.rotation.y = Math.sin(t * 0.35) * 0.06 * motion * (1 - split);
      root.current.rotation.x = Math.sin(t * 0.5) * 0.02 * motion;
    }
    if (shackle.current) {
      shackle.current.position.y = SCALE * 0.9 + open * 0.55;
      shackle.current.rotation.y = open * 0.75;
      shackle.current.position.x = open * 0.12;
    }
    if (left.current && right.current) {
      left.current.position.set(-split * 2.1, -split * 0.15, split * 0.5);
      left.current.rotation.set(0, -split * 1.05, split * 0.28);
      right.current.position.set(split * 2.1, -split * 0.15, split * 0.5);
      right.current.rotation.set(0, split * 1.05, -split * 0.28);
    }

    mats.gold.emissiveIntensity = 0.15 + glow * 0.45 + split * 0.6;
    mats.panel.emissiveIntensity = 0.35 + glow * 0.9;
    mats.keyholeMat.color.copy(KEYHOLE_COLOR).multiplyScalar(1.35 + glow * 3 + Math.sin(t * 2.4) * 0.2 + keyLight);

    if (aura.current) {
      const s = 7 + glow * 2.5 + split * 6 + turned * 1.5;
      aura.current.scale.setScalar(s);
      mats.auraMat.opacity = 0.28 + glow * 0.35 + split * 0.4 + turned * 0.35;
    }
    if (core.current) {
      core.current.scale.setScalar(0.5 + split * 9 + burst * 6);
      mats.coreMat.opacity = Math.min(1, split * 1.6);
    }
    if (ringGroup.current && ring.current) {
      ring.current.rotation.z += delta * (0.12 + glow * 0.55 + split * 1.4) * Math.max(0.2, motion);
      ringGroup.current.scale.setScalar(1 + split * 0.9);
      mats.ringMat.opacity = 0.9 * (1 - burst * 0.9);
      mats.ringMat.size = 0.05 + glow * 0.025;
    }
    if (keyhole.current) keyhole.current.visible = split < 0.35;
  });

  return (
    <group ref={root}>
      <mesh ref={aura} material={mats.auraMat} position={[0, 0, -0.6]} renderOrder={-1}>
        <planeGeometry args={[1, 1]} />
      </mesh>

      <group ref={ringGroup} rotation={[1.22, 0.1, 0.32]}>
        <points ref={ring} geometry={parts.ringGeo} material={mats.ringMat} />
      </group>

      {([['L', left], ['R', right]] as const).map(([k, ref]) => {
        const half = parts[k];
        return (
          <group key={k} ref={ref}>
            <mesh geometry={half.body} material={mats.gold} castShadow />
            <mesh geometry={half.panel} material={mats.panel} position={[0, 0, FRONT_Z + 0.004]} />
            <mesh geometry={half.rim} material={mats.gold} position={[0, 0, FRONT_Z + 0.01]} />
          </group>
        );
      })}

      <group ref={shackle}>
        <mesh geometry={parts.shackleArc} material={mats.gold} castShadow />
        {[-0.62, 0.62].map((x) => (
          <mesh key={x} material={mats.gold} position={[x, -0.4, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.8, 20]} />
          </mesh>
        ))}
      </group>

      <mesh
        ref={keyhole}
        geometry={parts.keyholeGeo}
        material={mats.keyholeMat}
        position={[0, -SCALE * 0.36, FRONT_Z + 0.006]}
      >
        <mesh geometry={parts.keyholeRim} material={mats.gold} />
      </mesh>

      <mesh ref={core} material={mats.coreMat} position={[0, 0, 0.4]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}
