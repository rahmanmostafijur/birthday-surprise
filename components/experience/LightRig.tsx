'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AmbientLight, Color, HemisphereLight, Object3D, PointLight, SpotLight, Vector3 } from 'three';
import { BEATS, SCENES, beat, memoryFocus, sceneWeight, type SceneKey } from '@/lib/timeline';
import { ORIGINS, getWorld } from '@/lib/world';
import { SECRET_ORIGIN, SECRET_LAYOUT } from '@/lib/secretWorld';
import { candlelight } from '@/lib/candles';
import { experience } from '@/lib/store';

/*
 * One fixed set of lights travels with the story. Each chapter defines a
 * lighting "preset"; presets are blended by scene weight. Keeping the light
 * count constant avoids shader recompiles (and stutter) between chapters.
 */

interface LightState {
  keyPos: Vector3;
  keyTarget: Vector3;
  keyIntensity: number;
  keyColor: Color;
  heroPos: Vector3;
  heroIntensity: number;
  heroColor: Color;
  warm: Vector3[];
  warmIntensity: number;
}

const WARM = new Color('#ffc896');
const SCENE_KEYS = Object.keys(SCENES) as SceneKey[];

function makeState(): LightState {
  return {
    keyPos: new Vector3(), keyTarget: new Vector3(), keyIntensity: 0, keyColor: new Color(),
    heroPos: new Vector3(), heroIntensity: 0, heroColor: new Color(),
    warm: [new Vector3(), new Vector3(), new Vector3()], warmIntensity: 0,
  };
}

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

function preset(key: SceneKey, p: number, t: number, portrait: boolean, out: LightState): void {
  const flicker = 1 + Math.sin(t * 9) * 0.04 + Math.sin(t * 13.7) * 0.03;
  switch (key) {
    case 'intro': {
      const glow = beat(p, BEATS.heartGlow);
      const split = beat(p, BEATS.heartSplit);
      out.keyPos.set(3.5, 7, 7); out.keyTarget.set(0, 0, 0); out.keyIntensity = 55; out.keyColor.set('#ffe2c4');
      out.heroPos.set(0, 0.3, 1.6); out.heroIntensity = 7 + glow * 18 + split * 60; out.heroColor.set('#ffc477');
      out.warm[0].set(-4.3, -1.2, 1.6); out.warm[1].set(4.2, -1.2, 1.8); out.warm[2].set(0, -1.6, -4.2);
      out.warmIntensity = 3.2 * flicker;
      return;
    }
    case 'reveal': {
      const z = ORIGINS.reveal[2];
      out.keyPos.set(2.5, 7.5, z + 7); out.keyTarget.set(0, -1, z); out.keyIntensity = 70; out.keyColor.set('#ffe6d2');
      out.heroPos.set(0, 2.4, z - 0.6); out.heroIntensity = 9; out.heroColor.set('#ffd0ae');
      // The cake's own candlelight; it goes with the flames (see cakeLight).
      out.warm[0].set(0, 1.05, z + 0.55); out.warm[1].set(-2.4, -1.3, z + 1.4); out.warm[2].set(2.5, -1.3, z + 1.3);
      out.warmIntensity = 4 * flicker;
      return;
    }
    case 'story': {
      const world = getWorld(portrait);
      const f = memoryFocus(p);
      const idx = f.index >= 0 ? f.index : Math.max(0, Math.min(4, Math.round(((p - 0.405) / 0.18) * 4)));
      const m = world.memories[idx];
      out.keyPos.copy(m.faceTarget).add(v(1.5, 3.5, 0.5)); out.keyTarget.copy(m.position); out.keyIntensity = 12;
      out.keyColor.set('#ffe0c0');
      out.heroPos.copy(m.position).lerp(m.faceTarget, 0.35).add(v(0, 0.6, 0)); out.heroIntensity = 2 + f.strength * 2;
      out.heroColor.set('#ffcf98');
      const c = world.storyCurve;
      const along = Math.min(0.98, Math.max(0.02, (p - 0.36) / 0.27));
      out.warm[0].copy(c.getPointAt(along)).setY(-1.2);
      out.warm[1].copy(c.getPointAt(Math.min(1, along + 0.08))).setY(-1.2);
      out.warm[2].copy(c.getPointAt(Math.max(0, along - 0.06))).setY(-1.2);
      out.warmIntensity = 1.4;
      return;
    }
    case 'reasons': {
      const [x, y, z] = ORIGINS.reasons;
      out.keyPos.set(x + 3, y + 6, z + 7); out.keyTarget.set(x, y, z); out.keyIntensity = 40; out.keyColor.set('#ffd6d6');
      out.heroPos.set(x, y, z); out.heroIntensity = 9 + Math.sin(t * 2.2) * 2; out.heroColor.set('#ff6f8a');
      out.warm[0].set(x - 3.5, y + 1, z + 2); out.warm[1].set(x + 3.5, y - 1, z + 2); out.warm[2].set(x, y + 2.5, z + 4);
      out.warmIntensity = 3;
      return;
    }
    case 'finale': {
      const z = ORIGINS.finale[2];
      const open = beat(p, BEATS.lidOpen);
      out.keyPos.set(2.6, 6.5, z + 5.5); out.keyTarget.set(0, -0.9, z); out.keyIntensity = 38; out.keyColor.set('#ffe0c2');
      out.heroPos.set(0, 0.6 + open * 0.8, z - 0.2); out.heroIntensity = 1.5 + open * 9; out.heroColor.set('#ffc06a');
      out.warm[0].set(-1.05, -0.2, z + 0.4); out.warm[1].set(1.1, -0.3, z + 0.3); out.warm[2].set(-3, -1.2, z + 1.2);
      out.warmIntensity = 3.6 * flicker;
      return;
    }
  }
}

/** Lighting of the secret world: dark at the door, warm candlelight in the room. */
function secretPreset(t: number, out: LightState): void {
  const { secret } = experience;
  const [x, y, z] = SECRET_ORIGIN;
  const photo = SECRET_LAYOUT.photo;
  const flicker = 1 + Math.sin(t * 9) * 0.04 + Math.sin(t * 13.7) * 0.03;
  const inside = Math.max(secret.open, secret.room);
  out.keyPos.set(x + 2.5, y + 7, z + photo[2] + 6); out.keyTarget.set(x + photo[0], y + photo[1], z + photo[2]);
  // The room falls quiet around the gift photograph.
  const hush = 1 - secret.closeup * 0.6;
  out.keyIntensity = (6 + inside * 34) * hush; out.keyColor.set('#ffdcb8');
  // The hero light starts at the door's keyhole, then lights the photograph.
  const door = SECRET_LAYOUT.door;
  out.heroPos.set(x, y + 0.4 + inside * 1.6, z + door[2] - 1.5 + (photo[2] - door[2] + 3.5) * inside);
  out.heroIntensity = 3 + secret.door * 6 + secret.flood * 30 + secret.room * 10; out.heroColor.set('#ffc477');
  out.warm[0].set(x - 2.6, y - 1.3, z + 0.5); out.warm[1].set(x + 2.6, y - 1.3, z + 0.5); out.warm[2].set(x, y - 1.2, z + photo[2] + 1.4);
  out.warmIntensity = (0.4 + inside * 3.8) * flicker * hush;
}

function blendInto(target: LightState, src: LightState, w: number): void {
  target.keyPos.addScaledVector(src.keyPos, w);
  target.keyTarget.addScaledVector(src.keyTarget, w);
  target.keyIntensity += src.keyIntensity * w;
  target.keyColor.r += src.keyColor.r * w; target.keyColor.g += src.keyColor.g * w; target.keyColor.b += src.keyColor.b * w;
  target.heroPos.addScaledVector(src.heroPos, w);
  target.heroIntensity += src.heroIntensity * w;
  target.heroColor.r += src.heroColor.r * w; target.heroColor.g += src.heroColor.g * w; target.heroColor.b += src.heroColor.b * w;
  target.warm.forEach((wp, i) => wp.addScaledVector(src.warm[i], w));
  target.warmIntensity += src.warmIntensity * w;
}

function reset(s: LightState): void {
  s.keyPos.set(0, 0, 0); s.keyTarget.set(0, 0, 0); s.keyIntensity = 0; s.keyColor.setRGB(0, 0, 0);
  s.heroPos.set(0, 0, 0); s.heroIntensity = 0; s.heroColor.setRGB(0, 0, 0);
  s.warm.forEach((w) => w.set(0, 0, 0)); s.warmIntensity = 0;
}

/** How much darker the birthday chapter stays once every candle is out. */
const AFTER_CANDLES = 0.32;

interface LightRigProps {
  portrait: boolean;
}

export function LightRig({ portrait }: LightRigProps) {
  const key = useRef<SpotLight>(null);
  const hero = useRef<PointLight>(null);
  const warm = useRef<(PointLight | null)[]>([]);
  const ambient = useRef<AmbientLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const scratch = useMemo(() => ({ blended: makeState(), single: makeState() }), []);
  const shadowSize = experience.quality === 'high' ? 2048 : 1024;

  useFrame((state) => {
    const p = experience.progress;
    const t = state.clock.elapsedTime;
    const { blended, single } = scratch;
    reset(blended);
    let total = 0;
    for (const k of SCENE_KEYS) {
      const w = sceneWeight(p, k, 0.025);
      if (w <= 0) continue;
      preset(k, p, t, portrait, single);
      blendInto(blended, single, w);
      total += w;
    }
    if (experience.secret.active) {
      reset(blended);
      secretPreset(t, blended);
      total = 1;
    }
    if (total <= 0) return;
    const inv = 1 / total;
    // Darkness for the candle wish and the secret door; glow for the celebration.
    const cake = experience.secret.active ? 0 : sceneWeight(p, 'reveal', 0.025);
    // The candles' own light goes with their flames, and the room around the cake grows a little darker.
    const flames = candlelight();
    const cakeLight = cake > 0 ? 1.75 * flames : 1;
    const lit = (1 - experience.dim * 0.85) * (1 - Math.min(1, cake) * (1 - flames) * AFTER_CANDLES);

    if (key.current) {
      key.current.position.copy(blended.keyPos).multiplyScalar(inv);
      target.position.copy(blended.keyTarget).multiplyScalar(inv);
      target.updateMatrixWorld();
      key.current.intensity = blended.keyIntensity * inv * lit;
      key.current.color.copy(blended.keyColor).multiplyScalar(inv);
    }
    if (hero.current) {
      hero.current.position.copy(blended.heroPos).multiplyScalar(inv);
      hero.current.intensity = blended.heroIntensity * inv * lit + experience.glow * 40;
      hero.current.color.copy(blended.heroColor).multiplyScalar(inv);
    }
    warm.current.forEach((l, i) => {
      if (!l) return;
      l.position.copy(blended.warm[i]).multiplyScalar(inv);
      l.intensity = blended.warmIntensity * inv * lit * (i === 0 ? cakeLight : 1);
    });
    if (ambient.current) ambient.current.intensity = 0.32 * lit;
    if (hemi.current) hemi.current.intensity = 0.55 * lit;
  });

  return (
    <>
      <ambientLight ref={ambient} intensity={0.32} color="#3d3558" />
      <hemisphereLight ref={hemi} args={['#46548c', '#3a1a22', 0.55]} />
      <primitive object={target} />
      <spotLight
        ref={key}
        target={target}
        angle={0.62}
        penumbra={0.75}
        decay={1.2}
        distance={40}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <pointLight ref={hero} decay={1.6} distance={14} />
      {[0, 1, 2].map((i) => (
        <pointLight key={i} ref={(el) => { warm.current[i] = el; }} color={WARM} decay={1.8} distance={8} />
      ))}
    </>
  );
}
