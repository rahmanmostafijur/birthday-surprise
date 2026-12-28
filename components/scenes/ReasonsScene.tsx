'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, Vector3 } from 'three';
import { GlassHeart } from '@/components/objects/GlassHeart';
import { CARD_H, CARD_W, GlassLoveCard } from '@/components/objects/GlassLoveCard';
import { HiddenKey } from '@/components/objects/GoldenKey';

/** Index of the orbiting note that hides a golden key behind its corner. */
const KEY_CARD = 3;
import { birthdayConfig } from '@/config/birthday';
import { BEATS, beat, easeInOutCubic, lerp } from '@/lib/timeline';
import { ORIGINS, getWorld } from '@/lib/world';
import { experience } from '@/lib/store';

const HEIGHTS = [0.05, 0.75, -0.55, 0.45, -0.75, 0.65, -0.3, 0.3];
const TURNS = Math.PI * 2 * 1.25;

/** Chapter 4: a glass heart wrapped in an orbit of love notes. */
export function ReasonsScene() {
  const portrait = experience.isPortrait;
  const world = getWorld(portrait);
  const { featured, others } = birthdayConfig.reasons;
  const messages = useMemo(() => [featured, ...others], [featured, others]);
  const cards = useRef<(Group | null)[]>([]);
  const origin = useMemo(() => new Vector3(...ORIGINS.reasons), []);
  const focusLocal = useMemo(() => world.cards.focusPosition.clone().sub(origin), [world, origin]);
  const tmp = useMemo(() => new Vector3(), []);

  useFrame((state) => {
    const p = experience.progress;
    const t = state.clock.elapsedTime * experience.motion;
    const orbit = easeInOutCubic(beat(p, BEATS.reasonsOrbit));
    const focus = easeInOutCubic(beat(p, BEATS.cardFocus));
    const ring = (1 - orbit) * TURNS + Math.sin(t * 0.2) * 0.04 * (1 - focus);
    const R = world.cards.radius;
    const n = messages.length;
    const cardScale = portrait ? 0.8 : 1;

    cards.current.forEach((g, i) => {
      if (!g) return;
      const theta = (i / n) * Math.PI * 2 + ring;
      const bob = Math.sin(t * 0.8 + i * 1.3) * 0.06;
      tmp.set(Math.sin(theta) * R, HEIGHTS[i % HEIGHTS.length] + bob, Math.cos(theta) * R);
      let rotY = theta;
      let rotZ = Math.sin(i * 2.1) * 0.06;
      let scale = cardScale * (i === 0 ? 1.05 : 0.9);

      if (i === 0 && focus > 0) {
        tmp.lerp(focusLocal, focus);
        rotY = lerp(rotY, 0, focus);
        rotZ = lerp(rotZ, 0, focus);
        scale = lerp(scale, cardScale * 1.08, focus);
      } else if (focus > 0) {
        // Other notes drift back a little so the chosen one reads clearly.
        tmp.multiplyScalar(1 + focus * 0.12);
      }
      g.position.copy(tmp);
      g.rotation.set(0, rotY, rotZ);
      g.scale.setScalar(scale);
    });
  });

  return (
    <group position={[...ORIGINS.reasons]}>
      <GlassHeart />
      {messages.map((m, i) => (
        <group key={i} ref={(el) => { cards.current[i] = el; }}>
          <GlassLoveCard message={m} featured={i === 0} />
          {/* Hidden key 4: peeking from behind the corner of one orbiting note. */}
          {i === KEY_CARD && (
            <HiddenKey id="reasons" position={[CARD_W / 2 - 0.02, -CARD_H / 2 + 0.16, -0.07]} rotation={[0, 0, 0.75]} scale={0.3} />
          )}
        </group>
      ))}
    </group>
  );
}
