'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, PerspectiveCamera, Vector3 } from 'three';
import { getWorld, progressToCurveParam } from '@/lib/world';
import { experience } from '@/lib/store';

interface CameraRigProps {
  portrait: boolean;
}

/** Flies the camera along keyframed curves driven by scroll progress. */
export function CameraRig({ portrait }: CameraRigProps) {
  const world = getWorld(portrait);
  const curves = useMemo(() => ({
    pos: new CatmullRomCurve3(world.cameraKeys.map((k) => new Vector3(...k.pos)), false, 'centripetal'),
    look: new CatmullRomCurve3(world.cameraKeys.map((k) => new Vector3(...k.look)), false, 'centripetal'),
  }), [world]);

  const pos = useMemo(() => new Vector3(), []);
  const look = useMemo(() => new Vector3(), []);
  const parallax = useRef({ x: 0, y: 0 });

  useFrame((state, delta) => {
    const cam = state.camera as PerspectiveCamera;
    if (cam.fov !== world.fov) {
      cam.fov = world.fov;
      cam.updateProjectionMatrix();
    }
    const u = progressToCurveParam(world.cameraKeys, experience.progress);
    curves.pos.getPoint(u, pos);
    curves.look.getPoint(u, look);

    // Gentle pointer parallax, eased so it never fights the scroll motion.
    const k = 1 - Math.exp(-delta * 2.5);
    const amount = 0.18 * experience.motion;
    parallax.current.x += (experience.pointer.x * amount - parallax.current.x) * k;
    parallax.current.y += (experience.pointer.y * amount - parallax.current.y) * k;

    cam.position.set(pos.x + parallax.current.x, pos.y + parallax.current.y, pos.z);
    cam.lookAt(look);
  });

  return null;
}
