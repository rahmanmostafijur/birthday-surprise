'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, PerspectiveCamera, Vector3 } from 'three';
import { getWorld, progressToCurveParam } from '@/lib/world';
import { getCloseupCamera, getSecretCameraKeys } from '@/lib/secretWorld';
import { CONSTELLATION_CAMERA, CONSTELLATION_DISTANCE, CONSTELLATION_PITCH } from '@/lib/constellation';
import { experience } from '@/lib/store';

/** Straight ahead and a little up, into the night sky. */
const CONSTELLATION_GAZE = new Vector3(0, Math.sin(CONSTELLATION_PITCH), -Math.cos(CONSTELLATION_PITCH))
  .multiplyScalar(CONSTELLATION_DISTANCE);

interface CameraRigProps {
  portrait: boolean;
}

/** Flies the camera along keyframed curves driven by scroll progress. */
export function CameraRig({ portrait }: CameraRigProps) {
  const world = getWorld(portrait);
  const secretKeys = useMemo(() => getSecretCameraKeys(portrait), [portrait]);
  const closeup = useMemo(() => {
    const { pos, look } = getCloseupCamera(portrait);
    return { pos: new Vector3(...pos), look: new Vector3(...look) };
  }, [portrait]);
  const curves = useMemo(() => ({
    pos: new CatmullRomCurve3(world.cameraKeys.map((k) => new Vector3(...k.pos)), false, 'centripetal'),
    look: new CatmullRomCurve3(world.cameraKeys.map((k) => new Vector3(...k.look)), false, 'centripetal'),
    secretPos: new CatmullRomCurve3(secretKeys.map((k) => new Vector3(...k.pos)), false, 'centripetal'),
    secretLook: new CatmullRomCurve3(secretKeys.map((k) => new Vector3(...k.look)), false, 'centripetal'),
  }), [world, secretKeys]);

  const pos = useMemo(() => new Vector3(), []);
  const look = useMemo(() => new Vector3(), []);
  const parallax = useRef({ x: 0, y: 0 });

  useFrame((state, delta) => {
    const cam = state.camera as PerspectiveCamera;
    if (cam.fov !== world.fov) {
      cam.fov = world.fov;
      cam.updateProjectionMatrix();
    }
    if (experience.secret.active) {
      const s = progressToCurveParam(secretKeys, experience.secret.cam);
      curves.secretPos.getPoint(s, pos);
      curves.secretLook.getPoint(s, look);
      pos.lerp(closeup.pos, experience.secret.closeup);
      look.lerp(closeup.look, experience.secret.closeup);
    } else if (experience.constellation.active) {
      pos.set(...CONSTELLATION_CAMERA);
      look.copy(pos).add(CONSTELLATION_GAZE);
    } else {
      const u = progressToCurveParam(world.cameraKeys, experience.progress);
      curves.pos.getPoint(u, pos);
      curves.look.getPoint(u, look);
    }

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
