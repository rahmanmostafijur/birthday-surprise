'use client';

import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { KEY_IDS, keyStore } from '@/lib/keys';
import { keyAnchors, keyButtons } from '@/lib/keyRegistry';
import { isSceneActive } from '@/lib/timeline';
import { experience } from '@/lib/store';

/** Beyond this distance a key is too small to notice, so it can't be tapped. */
const MAX_DISTANCE = 15;
const MIN_TARGET_PX = 44;
const MAX_TARGET_PX = 110;
/** World-space radius around a key that counts as touching it. */
const HIT_RADIUS = 0.42;

/**
 * Pins each key's invisible DOM hotspot over its 3D key, and hides it when
 * the key is in another chapter, off screen, behind the camera or too far.
 */
export function KeyProjector() {
  const size = useThree((s) => s.size);
  const world = useMemo(() => new Vector3(), []);
  const edge = useMemo(() => new Vector3(), []);
  const right = useMemo(() => new Vector3(), []);

  useFrame(({ camera }) => {
    const collected = keyStore.get();
    for (const id of KEY_IDS) {
      const btn = keyButtons.get(id);
      if (!btn) continue;
      const obj = keyAnchors.get(id);
      let show = !!obj && !collected.includes(id) && !experience.secret.active && isSceneActive(experience.progress, id, 0);
      if (show && obj) {
        obj.getWorldPosition(world);
        show = world.distanceTo(camera.position) < MAX_DISTANCE;
        right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(HIT_RADIUS);
        edge.copy(world).add(right).project(camera);
        world.project(camera);
        const x = (world.x * 0.5 + 0.5) * size.width;
        const y = (-world.y * 0.5 + 0.5) * size.height;
        show = show && world.z < 1 && x > 0 && x < size.width && y > 0 && y < size.height;
        if (show) {
          const px = Math.abs(edge.x - world.x) * size.width;
          const d = Math.min(MAX_TARGET_PX, Math.max(MIN_TARGET_PX, px));
          btn.style.width = `${d.toFixed(0)}px`;
          btn.style.height = `${d.toFixed(0)}px`;
          btn.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
      }
      const visible = show ? 'visible' : 'hidden';
      if (btn.style.visibility !== visible) btn.style.visibility = visible;
      if (!show && experience.keyHover === id) experience.keyHover = null;
    }
  });

  return null;
}
