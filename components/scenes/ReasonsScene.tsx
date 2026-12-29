'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Euler, Group, MathUtils, Quaternion, Vector3, type Camera } from 'three';
import { GlassHeart } from '@/components/objects/GlassHeart';
import { CARD_H, CARD_W, LoveNote } from '@/components/objects/LoveNote';
import { HiddenKey } from '@/components/objects/GoldenKey';
import { birthdayConfig } from '@/config/birthday';
import { BEATS, beat, easeInOutCubic, lerp } from '@/lib/timeline';
import { ORIGINS, getWorld } from '@/lib/world';
import { canPick, reasonDeck } from '@/lib/reasonDeck';
import { experience, isAway } from '@/lib/store';

/** Index of the orbiting note that hides a golden key behind its corner. */
const KEY_CARD = 3;
/** Where the key peeks out from behind the note's lower corner: beside it, or below it where the screen ends. */
const KEY_PLACE: Record<'landscape' | 'portrait', { position: [number, number, number]; rotation: [number, number, number] }> = {
  landscape: { position: [CARD_W / 2 - 0.02, -CARD_H / 2 + 0.16, -0.07], rotation: [0, 0, 0.75] },
  portrait: { position: [CARD_W / 2 - 0.42, -CARD_H / 2 - 0.06, -0.07], rotation: [0, 0, Math.PI - 0.35] },
};
const HEIGHTS = [0.05, 0.75, -0.55, 0.45, -0.75, 0.65, -0.3, 0.3];
const TURNS = Math.PI * 2 * 1.25;
/** Distance from the camera at which a picked note is held. */
const HOLD_DISTANCE = { landscape: 4.6, portrait: 5.9 } as const;
/** How squarely a note must face the camera before it can be picked (cosine). */
const FACING_LIMIT = 0.45;

interface Scratch {
  spot: Vector3;
  held: Vector3;
  normal: Vector3;
  corner: Vector3;
  orbit: Quaternion;
  facing: Quaternion;
  euler: Euler;
}

/** Pins a note's button over it, or hides the button while the note is turned away. */
function pinButton(index: number, card: Group, camera: Camera, width: number, height: number, tmp: Scratch, allowed: boolean): void {
  const btn = reasonDeck.buttons.get(index);
  if (!btn) return;
  let show = allowed;
  if (show) {
    card.getWorldPosition(tmp.spot);
    tmp.normal.set(0, 0, 1).transformDirection(card.matrixWorld);
    tmp.held.copy(camera.position).sub(tmp.spot).normalize();
    show = tmp.normal.dot(tmp.held) > FACING_LIMIT;
    tmp.corner.set(CARD_W / 2, CARD_H / 2, 0);
    card.localToWorld(tmp.corner).project(camera);
    tmp.spot.project(camera);
    show = show && tmp.spot.z < 1 && Math.abs(tmp.spot.x) < 0.98 && Math.abs(tmp.spot.y) < 0.98;
    if (show) {
      const w = Math.max(44, Math.abs(tmp.corner.x - tmp.spot.x) * width);
      const h = Math.max(44, Math.abs(tmp.corner.y - tmp.spot.y) * height);
      btn.style.width = `${w.toFixed(0)}px`;
      btn.style.height = `${h.toFixed(0)}px`;
      btn.style.transform = `translate3d(${((tmp.spot.x * 0.5 + 0.5) * width).toFixed(1)}px, ${((0.5 - tmp.spot.y * 0.5) * height).toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
  const value = show ? 'visible' : 'hidden';
  if (btn.style.visibility !== value) btn.style.visibility = value;
}

/** Chapter 4: a glass heart wrapped in an orbit of love notes she can pick up and read. */
export function ReasonsScene() {
  const portrait = experience.isPortrait;
  const world = getWorld(portrait);
  const size = useThree((s) => s.size);
  const { featured, others } = birthdayConfig.reasons;
  const messages = useMemo(() => [featured, ...others], [featured, others]);
  const cards = useRef<(Group | null)[]>([]);
  /** How far each note has been lifted out of the orbit, 0..1. */
  const lifted = useRef<number[]>(messages.map(() => 0));
  const hovered = useRef<number[]>(messages.map(() => 0));
  const origin = useMemo(() => new Vector3(...ORIGINS.reasons), []);
  const focusLocal = useMemo(() => world.cards.focusPosition.clone().sub(origin), [world, origin]);
  const tmp = useMemo<Scratch>(() => ({
    spot: new Vector3(), held: new Vector3(), normal: new Vector3(), corner: new Vector3(),
    orbit: new Quaternion(), facing: new Quaternion(), euler: new Euler(),
  }), []);

  useEffect(() => () => {
    reasonDeck.picked = null;
  }, []);

  useFrame((state, delta) => {
    const p = experience.progress;
    const { camera } = state;
    const t = state.clock.elapsedTime * experience.motion;
    const orbit = easeInOutCubic(beat(p, BEATS.reasonsOrbit));
    const focus = easeInOutCubic(beat(p, BEATS.cardFocus));
    const turn = (1 - orbit) * TURNS + Math.sin(t * 0.2) * 0.04 * (1 - focus);
    const R = world.cards.radius;
    const base = portrait ? 0.8 : 1;
    const pickable = canPick(p) && !isAway();
    if (!pickable) reasonDeck.picked = null;
    const ease = 1 - Math.exp(-delta * (experience.motion < 1 ? 20 : 5));

    cards.current.forEach((g, i) => {
      if (!g) return;
      const theta = (i / messages.length) * Math.PI * 2 + turn;
      const lift = (lifted.current[i] = MathUtils.lerp(lifted.current[i], reasonDeck.picked === i ? 1 : 0, ease));
      const hover = (hovered.current[i] = MathUtils.lerp(hovered.current[i], reasonDeck.hover === i && lift < 0.5 ? 1 : 0, ease));
      // While one note is being read, the others wait a little further off.
      const stepBack = reasonDeck.picked !== null && reasonDeck.picked !== i ? 0.06 : 0;
      const reach = R * (1 + focus * 0.12 * (i === 0 ? 0 : 1) + stepBack + hover * 0.06);
      tmp.spot.set(
        Math.sin(theta) * reach,
        HEIGHTS[i % HEIGHTS.length] + Math.sin(t * 0.8 + i * 1.3) * 0.06,
        Math.cos(theta) * reach,
      );
      let rotY = theta;
      let rotZ = Math.sin(i * 2.1) * 0.06 * (1 - hover);
      let scale = base * (i === 0 ? 1.05 : 0.9) * (1 + hover * 0.05);
      if (i === 0 && focus > 0) {
        tmp.spot.lerp(focusLocal, focus);
        rotY = lerp(rotY, 0, focus);
        rotZ = lerp(rotZ, 0, focus);
        scale = lerp(scale, base * 1.08, focus);
      }
      tmp.orbit.setFromEuler(tmp.euler.set(0, rotY, rotZ));

      if (lift > 0.001) {
        const k = MathUtils.smootherstep(lift, 0, 1);
        camera.getWorldDirection(tmp.held)
          .multiplyScalar(portrait ? HOLD_DISTANCE.portrait : HOLD_DISTANCE.landscape)
          .add(camera.position)
          .sub(origin);
        tmp.held.y += Math.sin(t * 0.9) * 0.03;
        tmp.facing.copy(camera.quaternion);
        tmp.spot.lerp(tmp.held, k);
        tmp.orbit.slerp(tmp.facing, k);
        scale = lerp(scale, base * 1.12, k);
      }
      g.position.copy(tmp.spot);
      g.quaternion.copy(tmp.orbit);
      g.scale.setScalar(scale);
      g.updateMatrixWorld();
      const free = reasonDeck.picked === null || reasonDeck.picked === i;
      pinButton(i, g, camera, size.width, size.height, tmp, pickable && free);
    });
  });

  return (
    <group position={[...ORIGINS.reasons]}>
      <GlassHeart />
      {messages.map((m, i) => (
        <group key={i} ref={(el) => { cards.current[i] = el; }}>
          <LoveNote message={m} featured={i === 0} />
          {/* Hidden key 4: peeking from behind the corner of one orbiting note. */}
          {i === KEY_CARD && (
            <HiddenKey id="reasons" {...KEY_PLACE[portrait ? 'portrait' : 'landscape']} scale={0.3} />
          )}
        </group>
      ))}
    </group>
  );
}
