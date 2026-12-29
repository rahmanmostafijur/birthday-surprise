'use client';

import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { CatmullRomCurve3, Vector3 } from 'three';
import { FRAME_H, FRAME_W, FloatingPhotoFrame } from '@/components/objects/FloatingPhotoFrame';
import { HiddenKey } from '@/components/objects/GoldenKey';
import { birthdayConfig } from '@/config/birthday';
import { STORY_FRAME_SCALE, getWorld } from '@/lib/world';
import { memoryFocus, smoothstep } from '@/lib/timeline';
import { experience } from '@/lib/store';
import { GoldenThread, LotusLights } from './StoryLake';

/** The memory whose frame hides a golden key. */
const KEY_MEMORY = 2;
/** Where the key peeks out, from the frame's outer top corner: beside it, or above it where the screen ends. */
const KEY_OFFSET = { landscape: { out: 0.1, up: -0.3 }, portrait: { out: -0.14, up: 0.2 } } as const;
const UP = new Vector3(0, 1, 0);

interface DecorFrame {
  position: Vector3;
  faceTarget: Vector3;
  scale: number;
  tilt: number;
  image: number;
}

/** Smaller photos floating further from the path for depth, all turned toward the traveller. */
function placeDecor(curve: CatmullRomCurve3, count: number): DecorFrame[] {
  return Array.from({ length: count }, (_, i) => {
    const t = 0.1 + (i / count) * 0.86;
    const p = curve.getPointAt(t);
    const n = new Vector3().crossVectors(curve.getTangentAt(t), UP).normalize();
    const side = i % 2 === 0 ? 1 : -1;
    const position = p.clone().addScaledVector(n, side * (6.2 + (i % 3) * 1.8)).setY(0.4 + ((i * 7) % 5) * 0.75);
    const faceTarget = curve.getPointAt(Math.max(0, t - 0.12)).setY(position.y);
    return { position, faceTarget, scale: 0.42 + (i % 3) * 0.12, tilt: ((i % 5) - 2) * 0.05, image: i * 2 + 1 };
  });
}

/** Chapter 3: five photographs above a lake at night, joined by one golden thread. */
export function OurStoryScene() {
  const portrait = experience.isPortrait;
  const world = getWorld(portrait);
  const memories = birthdayConfig.story.memories;
  const textures = useTexture(memories.map((m) => m.image));
  const scale = portrait ? STORY_FRAME_SCALE.portrait : STORY_FRAME_SCALE.landscape;
  const decor = useMemo(
    () => placeDecor(world.storyCurve, experience.quality === 'high' ? 9 : 5),
    [world],
  );

  // Tuck the key just behind the outer top corner of the third memory's frame.
  const { keySpot, keyTurn } = useMemo(() => {
    const m = world.memories[KEY_MEMORY];
    const offset = portrait ? KEY_OFFSET.portrait : KEY_OFFSET.landscape;
    const facing = m.faceTarget.clone().sub(m.position).setY(0).normalize();
    const side = new Vector3().crossVectors(UP, facing).normalize();
    const p = m.position.clone()
      .addScaledVector(side, -m.side * (FRAME_W / 2 + offset.out) * scale)
      .addScaledVector(UP, (FRAME_H / 2 + offset.up) * scale)
      .addScaledVector(facing, -0.1);
    return { keySpot: [p.x, p.y, p.z] as [number, number, number], keyTurn: Math.atan2(facing.x, facing.z) };
  }, [world, scale, portrait]);

  return (
    <group>
      <GoldenThread curve={world.storyCurve} />
      <LotusLights curve={world.storyCurve} />

      {world.memories.map((m, i) => {
        const memory = memories[i];
        if (!memory) return null;
        return (
          <FloatingPhotoFrame
            key={memory.id}
            texture={textures[i]}
            position={m.position}
            faceTarget={m.faceTarget}
            date={memory.date}
            scale={scale}
            tilt={m.side * 0.05}
            seed={i * 1.7}
            // One rose for the first chapter, one more for each that follows.
            roses={i + 1}
            roseSide={m.side > 0 ? 1 : -1}
            getFocus={() => {
              const f = memoryFocus(experience.progress);
              return f.index === i ? f.strength : 0;
            }}
            // While one page is being read, the chapters ahead do not show through its words.
            getPresence={() => {
              const f = memoryFocus(experience.progress);
              return f.index >= 0 && f.index < i ? 1 - smoothstep(Math.min(1, f.strength * 1.7)) : 1;
            }}
          />
        );
      })}

      {/* Hidden key 3: peeking out from behind the top corner of the third photograph. */}
      <HiddenKey id="story" position={keySpot} rotation={[0, keyTurn, -0.5]} scale={0.3} />

      {decor.map((d, i) => (
        <FloatingPhotoFrame
          key={`decor-${i}`}
          texture={textures[d.image % textures.length]}
          position={d.position}
          faceTarget={d.faceTarget}
          scale={d.scale}
          tilt={d.tilt}
          seed={i * 3.1}
        />
      ))}
    </group>
  );
}
