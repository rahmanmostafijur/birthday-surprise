'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group } from 'three';
import { birthdayConfig } from '@/config/birthday';
import { SECRET_LAYOUT, getGiftSpot } from '@/lib/secretWorld';
import { easeInOutCubic, lerp, range, smoothstep } from '@/lib/timeline';
import { FLOOR_Y } from '@/lib/world';
import { experience } from '@/lib/store';
import { GrandPortrait } from './GrandPortrait';
import { LuxuryGiftBox } from './LuxuryGiftBox';
import { VelvetTable } from './VelvetTable';

const BOX_SCALE = 0.78;
/** Smaller on tall screens, where the open lid would otherwise reach over the photograph. */
const BOX_SCALE_PORTRAIT = 0.62;
const TABLE_SCALE = 0.55;
/** Square like the photograph itself, and just large enough to cover the portrait behind it. */
const PHOTO_SIZE = 3.06;
const IN_FRONT = 0.26;
/** How high the photograph floats above its straight path on the way. */
const ARC = 0.33;

const boxOpen = (): number => experience.secret.gift;
const boxGlow = (): number => experience.secret.room * 0.6;
const photoGlow = (): number => experience.secret.room * experience.secret.photo;

/** The gift photograph: rises out of the open box, growing into its place on the wall. */
function RisingPhoto({ from }: { from: readonly [number, number, number] }) {
  const root = useRef<Group>(null);

  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const { active, photo } = experience.secret;
    // Kept "visible" while the chapter is closed, so its shaders are prepared with the rest.
    g.visible = !active || photo > 0.001;
    const [x, y, z] = SECRET_LAYOUT.photo;
    const rise = smoothstep(range(photo, 0, 0.75));
    const travel = easeInOutCubic(range(photo, 0.12, 1));
    g.position.set(
      lerp(from[0], x, travel),
      lerp(from[1] + 0.5, y, rise) + Math.sin(travel * Math.PI) * ARC,
      lerp(from[2], z + IN_FRONT, travel),
    );
    g.rotation.set(0, (1 - travel) * -0.7, (1 - travel) * 0.16);
    g.scale.setScalar(lerp(0.08, 1, travel) * smoothstep(range(photo, 0, 0.08)) + 0.0001);
  });

  return (
    <group ref={root}>
      <GrandPortrait src={birthdayConfig.gift.photo} position={[0, 0, 0]} width={PHOTO_SIZE} height={PHOTO_SIZE} getGlow={photoGlow} />
    </group>
  );
}

/** The gift waiting in the secret room, on its own little velvet table. */
export function SecretGift() {
  const spot = getGiftSpot(experience.isPortrait);
  const tableHeight = (spot[1] - FLOOR_Y) / TABLE_SCALE;
  return (
    <group>
      <group position={[spot[0], FLOOR_Y, spot[2]]} scale={TABLE_SCALE}>
        <VelvetTable height={tableHeight} />
      </group>
      <group position={[spot[0], spot[1] + 0.02, spot[2]]} rotation={[0, -0.35, 0]} scale={experience.isPortrait ? BOX_SCALE_PORTRAIT : BOX_SCALE}>
        <LuxuryGiftBox getOpen={boxOpen} getGlow={boxGlow} />
      </group>
      <RisingPhoto from={spot} />
    </group>
  );
}
