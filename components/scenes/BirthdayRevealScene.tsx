'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Center, Text3D } from '@react-three/drei';
import { Group, Mesh } from 'three';
import { BirthdayCake } from '@/components/objects/BirthdayCake';
import { FloatingBalloons, type BalloonSpec } from '@/components/objects/FloatingBalloons';
import { Confetti } from '@/components/objects/Confetti';
import { WishBurst } from '@/components/objects/WishBurst';
import { HiddenKey } from '@/components/objects/GoldenKey';
import { RoseCluster } from '@/components/objects/RoseCluster';
import { CandleGroup, type CandleSpec } from '@/components/objects/Candle';
import { Floor } from '@/components/atmosphere/Ground';
import { materials } from '@/components/objects/materials';
import { birthdayConfig } from '@/config/birthday';
import { BEATS, beat, easeOutCubic } from '@/lib/timeline';
import { FLOOR_Y, ORIGINS } from '@/lib/world';
import { experience } from '@/lib/store';

const FONT = '/fonts/playfair-display-bold-italic.typeface.json';
const PEDESTAL_TOP = -1.0;
/** As large as her name can be without running behind the nearest balloons. */
const NAME_SIZE = 1;

const BALLOONS: BalloonSpec[] = [
  { position: [-4.4, 2.2, -1.5], finish: 'blush' },
  { position: [-5.3, 1.3, -0.6], finish: 'gold', scale: 0.9 },
  { position: [-3.7, 1.0, -2.4], finish: 'roseGold', scale: 0.85 },
  { position: [-5.0, 3.1, -2.6], finish: 'champagne', scale: 0.95 },
  { position: [-6.2, 2.4, -1.8], finish: 'blush', scale: 0.8 },
  { position: [4.5, 2.4, -1.4], finish: 'roseGold' },
  { position: [5.4, 1.4, -0.5], finish: 'blush', scale: 0.9 },
  { position: [3.8, 1.1, -2.3], finish: 'gold', scale: 0.85 },
  { position: [5.1, 3.2, -2.5], finish: 'blush', scale: 0.95 },
  { position: [6.3, 2.5, -1.9], finish: 'champagne', scale: 0.8 },
];

const CANDLES: CandleSpec[] = [
  { position: [-2.4, FLOOR_Y, 1.4], height: 0.7, radius: 0.15, jar: true },
  { position: [-2.9, FLOOR_Y, 0.6], height: 0.45, radius: 0.11 },
  { position: [2.5, FLOOR_Y, 1.3], height: 0.65, radius: 0.15, jar: true },
  { position: [3.0, FLOOR_Y, 0.5], height: 0.4, radius: 0.11 },
];

/** "Happy Birthday" + name in extruded, polished champagne-gold lettering. */
function Title() {
  const group = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const champagne = materials.champagne();
  const glow = materials.glow();

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const r = easeOutCubic(beat(experience.progress, BEATS.revealTitle));
    const t = state.clock.elapsedTime * experience.motion;
    const portrait = experience.isPortrait ? 0.5 : 1;
    g.scale.setScalar((0.82 + r * 0.18) * portrait);
    g.position.y = 2.15 - (1 - r) * 0.8 + Math.sin(t * 0.6) * 0.05;
    g.rotation.x = (1 - r) * 0.45;
    g.rotation.y = Math.sin(t * 0.25) * 0.05;
    if (halo.current) halo.current.scale.set(10 * portrait, 4.6 * portrait, 1);
  });

  const textProps = {
    font: FONT,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 5,
    curveSegments: 14,
    material: champagne,
  } as const;

  return (
    <group position={[0, 0, -2.6]}>
      <mesh ref={halo} material={glow} position={[0, 2.0, -0.8]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={group}>
        <Center position={[0, 0.95, 0]}>
          <Text3D {...textProps} size={0.62} height={0.12} letterSpacing={0.01} castShadow>
            {birthdayConfig.reveal.greeting}
          </Text3D>
        </Center>
        <Center position={[0, -0.6, 0]}>
          <Text3D {...textProps} size={NAME_SIZE} height={0.22} letterSpacing={0.02} castShadow>
            {birthdayConfig.name}
          </Text3D>
        </Center>
      </group>
    </group>
  );
}

/** Chapter 2: the light from the heart becomes a birthday celebration. */
export function BirthdayRevealScene() {
  return (
    <group position={[...ORIGINS.reveal]}>
      <Title />

      <mesh material={materials.marble()} position={[0, (FLOOR_Y + PEDESTAL_TOP) / 2 - 0.35, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.35, 1.5, PEDESTAL_TOP - FLOOR_Y - 0.7, 64]} />
      </mesh>
      <group position={[0, PEDESTAL_TOP, 0]}>
        <BirthdayCake />
      </group>

      <WishBurst position={[0, PEDESTAL_TOP + 1.9, 0]} />

      <FloatingBalloons balloons={BALLOONS} />
      <Confetti />

      <RoseCluster position={[-1.9, FLOOR_Y, 0.3]} count={16} radius={1.0} height={0.6} seed={31} />
      <RoseCluster position={[1.9, FLOOR_Y, 0.3]} count={16} radius={1.0} height={0.6} seed={37} />
      <RoseCluster position={[-4.6, FLOOR_Y, -0.6]} count={12} radius={1.0} height={0.4} seed={41} variant="pink" />
      <RoseCluster position={[4.6, FLOOR_Y, -0.6]} count={12} radius={1.0} height={0.4} seed={43} variant="pink" />
      <CandleGroup candles={CANDLES} />
      {/* Hidden key 2: resting among the roses beside the cake. */}
      <HiddenKey id="reveal" position={[0.62, PEDESTAL_TOP + 0.95, 0.78]} rotation={[-0.35, 0.5, 0.55]} scale={0.24} />

      <Floor position={[0, FLOOR_Y, -2]} />
    </group>
  );
}
