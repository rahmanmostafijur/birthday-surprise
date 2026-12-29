'use client';

import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { candleTarget } from '@/lib/candles';

/** Room for a finger around the flames, and the least width and height of the target. */
const PADDING_PX = 22;
const MIN_SIZE_PX = 72;

/** Keeps the touch target over the cake's candles, and notes where each flame is on screen. */
export function CandleProjector() {
  const size = useThree((s) => s.size);
  const world = useMemo(() => new Vector3(), []);

  useFrame(({ camera }) => {
    const { button, flames, isOffered } = candleTarget;
    if (!button) return;
    const visibility = isOffered && flames.size > 0 ? 'visible' : 'hidden';
    if (button.style.visibility !== visibility) button.style.visibility = visibility;
    if (visibility === 'hidden') return;

    candleTarget.points = Array.from(flames.entries()).sort(([a], [b]) => a - b).map(([, flame]) => {
      flame.getWorldPosition(world).project(camera);
      return { x: (world.x * 0.5 + 0.5) * size.width, y: (-world.y * 0.5 + 0.5) * size.height };
    });
    const xs = candleTarget.points.map((p) => p.x);
    const ys = candleTarget.points.map((p) => p.y);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const width = Math.max(MIN_SIZE_PX, right - left + PADDING_PX * 2);
    const height = Math.max(MIN_SIZE_PX, bottom - top + PADDING_PX * 2);
    button.style.width = `${width.toFixed(0)}px`;
    button.style.height = `${height.toFixed(0)}px`;
    button.style.transform = `translate3d(${((left + right - width) / 2).toFixed(1)}px, ${((top + bottom - height) / 2).toFixed(1)}px, 0)`;
  });

  return null;
}
