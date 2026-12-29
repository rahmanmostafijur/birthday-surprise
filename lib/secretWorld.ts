/**
 * Layout of the secret sixth chapter. It lives in the same continuous world
 * as the other chapters, far beyond the finale where fog keeps it invisible,
 * and is only rendered while the secret sequence is active.
 */
import type { CameraKey, Vec3 } from './world';

export const SECRET_ORIGIN: Vec3 = [0, 0, -300];

/** Positions relative to SECRET_ORIGIN. */
export const SECRET_LAYOUT = {
  /** Base centre of the heart-shaped door (the room's entrance). */
  door: [0, 0.7, 8] as Vec3,
  /** Centre of the framed photograph. */
  photo: [0, 0.95, -3.6] as Vec3,
  /** Where the five keys gather, between the camera and the door. */
  keys: [0, 0.75, 12.4] as Vec3,
} as const;

/** Where the gift box stands: beside the photograph, or below it on tall screens. */
export const getGiftSpot = (portrait: boolean): Vec3 => (portrait ? [0, -1.62, 0.4] : [2.45, -0.75, -1.8]);

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The camera's place while she looks at nothing but the gift photograph (`experience.secret.closeup`). */
export function getCloseupCamera(portrait: boolean): { pos: Vec3; look: Vec3 } {
  const [x, y, z] = SECRET_LAYOUT.photo;
  return { pos: add(SECRET_ORIGIN, [x, y, z + (portrait ? 9.7 : 6.7)]), look: add(SECRET_ORIGIN, [x, y, z]) };
}

/**
 * Camera keys along the secret path, keyed by `experience.secret.cam` (0..1):
 * in front of the door, through the doorway, then a slow settle in the room.
 * On wide screens the photo sits left of centre so the letter can sit right.
 */
export function getSecretCameraKeys(portrait: boolean): CameraKey[] {
  const back = portrait ? 1.3 : 1;
  const local: CameraKey[] = [
    { p: 0, pos: [0, 0.55, 8 + 8.5 * back], look: [0, 0.75, 8] },
    { p: 0.4, pos: [0, 0.6, 8 + 4.6 * back], look: [0, 0.75, 4] },
    { p: 0.62, pos: [0, 0.75, 7.2], look: [0, 0.85, -3.6] },
    portrait
      ? { p: 1, pos: [0, 0.8, 6.6], look: [0, 0.12, -3.6] }
      : { p: 1, pos: [0, 0.95, 4.2], look: [1.3, 0.85, -3.6] },
  ];
  return local.map((k) => ({ p: k.p, pos: add(SECRET_ORIGIN, k.pos), look: add(SECRET_ORIGIN, k.look) }));
}
