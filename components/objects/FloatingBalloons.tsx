'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CatmullRomCurve3,
  Color,
  Group,
  LatheGeometry,
  MeshPhysicalMaterial,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { experience } from '@/lib/store';

type Finish = 'blush' | 'roseGold' | 'gold' | 'champagne';

export interface BalloonSpec {
  position: [number, number, number];
  finish: Finish;
  scale?: number;
}

function balloonProfile(): Vector2[] {
  const pts: Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * (i / 40);
    // Ellipsoid, slightly fuller at the top and pinched toward the knot.
    const y = Math.cos(a) * 0.62;
    const pinch = a > Math.PI * 0.72 ? 1 - Math.pow((a - Math.PI * 0.72) / (Math.PI * 0.28), 2) * 0.55 : 1;
    const r = Math.sin(a) * 0.5 * (1 + 0.05 * Math.cos(a)) * pinch;
    pts.push(new Vector2(Math.max(r, 0.012), y - 0.04));
  }
  return pts;
}

function createMaterial(finish: Finish): MeshPhysicalMaterial {
  switch (finish) {
    case 'gold':
      return new MeshPhysicalMaterial({ color: '#f0c27f', metalness: 0.85, roughness: 0.18, clearcoat: 1, envMapIntensity: 1.6 });
    case 'roseGold':
      return new MeshPhysicalMaterial({ color: '#eaa48e', metalness: 0.75, roughness: 0.2, clearcoat: 1, envMapIntensity: 1.6 });
    case 'champagne':
      return new MeshPhysicalMaterial({ color: '#f6dcc0', metalness: 0.45, roughness: 0.22, clearcoat: 1 });
    default:
      return new MeshPhysicalMaterial({
        color: '#f3a2b4', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1,
        sheen: 0.5, sheenColor: new Color('#ffd6df'),
      });
  }
}

interface FloatingBalloonsProps {
  balloons: BalloonSpec[];
}

/** Glossy balloons with ribbons, bobbing gently. */
export function FloatingBalloons({ balloons }: FloatingBalloonsProps) {
  const groups = useRef<(Group | null)[]>([]);

  const shared = useMemo(() => {
    const body = new LatheGeometry(balloonProfile(), 40);
    const mats: Record<Finish, MeshPhysicalMaterial> = {
      blush: createMaterial('blush'),
      roseGold: createMaterial('roseGold'),
      gold: createMaterial('gold'),
      champagne: createMaterial('champagne'),
    };
    const strings = balloons.map((_, i) => {
      const sway = (i % 2 === 0 ? 1 : -1) * 0.12;
      const curve = new CatmullRomCurve3([
        new Vector3(0, -0.68, 0),
        new Vector3(sway, -1.3, 0.05),
        new Vector3(-sway * 0.6, -2.0, -0.04),
        new Vector3(sway * 0.4, -2.8, 0),
      ]);
      return new TubeGeometry(curve, 24, 0.006, 4, false);
    });
    return { body, mats, strings };
  }, [balloons]);

  useEffect(() => () => {
    shared.body.dispose();
    Object.values(shared.mats).forEach((m) => m.dispose());
    shared.strings.forEach((s) => s.dispose());
  }, [shared]);

  useFrame((state) => {
    const t = state.clock.elapsedTime * experience.motion;
    groups.current.forEach((g, i) => {
      if (!g) return;
      const b = balloons[i];
      g.position.y = b.position[1] + Math.sin(t * 0.7 + i * 1.3) * 0.12;
      g.rotation.z = Math.sin(t * 0.5 + i) * 0.06;
      g.rotation.y = t * 0.1 + i;
    });
  });

  return (
    <>
      {balloons.map((b, i) => (
        <group key={i} ref={(el) => { groups.current[i] = el; }} position={b.position} scale={b.scale ?? 1}>
          <mesh geometry={shared.body} material={shared.mats[b.finish]} castShadow />
          <mesh material={shared.mats[b.finish]} position={[0, -0.68, 0]}>
            <coneGeometry args={[0.05, 0.08, 12]} />
          </mesh>
          <mesh geometry={shared.strings[i]}>
            <meshStandardMaterial color="#e8bb72" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </>
  );
}
