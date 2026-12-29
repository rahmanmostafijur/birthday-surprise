'use client';

import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { SECRET_ORIGIN, getGiftSpot } from '@/lib/secretWorld';
import { experience } from '@/lib/store';

/** The gift box in the secret room, for the button that opens it. */
const secretGift = (portrait: boolean): readonly [number, number, number] => {
  const [x, y, z] = getGiftSpot(portrait);
  return [SECRET_ORIGIN[0] + x, SECRET_ORIGIN[1] + y + 0.4, SECRET_ORIGIN[2] + z];
};

/** Reference scale: world-unit size in px at which overlays are designed. */
const BASE_PX_PER_UNIT = 118;

export const ANCHORS: Record<string, readonly [number, number, number]> = {
  headline: [0, 2.75, 0],
  countdown: [0, 0.36, 0.4],
  comeBack: [0, -1.92, 0.3],
  secretGift: secretGift(false),
};

/** Portrait screens stack the headline in several lines, so it sits higher. */
const PORTRAIT_ANCHORS: Record<string, readonly [number, number, number]> = {
  headline: [0, 3.55, 0],
  countdown: [0, 0.52, 0.4],
  comeBack: [0, -2.05, 0.3],
  secretGift: secretGift(true),
};

/**
 * Pins DOM overlays (registered via registerAnchor) to points in the 3D
 * world, so the countdown sits inside the heart at any screen size.
 */
export function ScreenAnchor() {
  const size = useThree((s) => s.size);
  const isPortrait = size.width < size.height * 0.9;
  const points = useMemo(
    () =>
      Object.entries(isPortrait ? PORTRAIT_ANCHORS : ANCHORS).map(([name, p]) => ({
        name,
        world: new Vector3(...p),
      })),
    [isPortrait],
  );
  const a = useMemo(() => new Vector3(), []);
  const b = useMemo(() => new Vector3(), []);

  useFrame(({ camera }) => {
    for (const { name, world } of points) {
      const el = experience.anchors.get(name);
      if (!el) continue;
      a.copy(world).project(camera);
      b.copy(world).add({ x: 1, y: 0, z: 0 } as Vector3).project(camera);
      const x = (a.x * 0.5 + 0.5) * size.width;
      const y = (-a.y * 0.5 + 0.5) * size.height;
      const pxPerUnit = Math.abs(b.x - a.x) * 0.5 * size.width;
      const scale = Math.min(1.7, Math.max(0.45, pxPerUnit / BASE_PX_PER_UNIT));
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    }
  });

  return null;
}
