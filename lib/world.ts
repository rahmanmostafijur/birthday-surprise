/**
 * World layout: where each chapter lives in 3D space, the curved memory
 * pathway, and the camera keyframes that fly between them. All chapters share
 * one continuous world along -Z so transitions are real camera moves.
 */
import { CatmullRomCurve3, Vector3 } from 'three';
import { BEATS, MEMORY_DWELL } from './timeline';

export type Vec3 = readonly [number, number, number];

export const ORIGINS = {
  intro: [0, 0, 0],
  reveal: [0, 0, -45],
  reasons: [0, 0.3, -165],
  finale: [0, 0, -205],
} as const satisfies Record<string, Vec3>;

export const FLOOR_Y = -2.2;

const STORY_POINTS: Vec3[] = [
  [0, 0, -66],
  [2.6, 0, -79],
  [-2.6, 0, -92],
  [2.6, 0, -105],
  [-2.6, 0, -118],
  [2.2, 0, -131],
  [0, 0, -145],
];

/** Position of each memory along the pathway (0..1 of the curve length). */
const MEMORY_T = [0.14, 0.32, 0.5, 0.68, 0.86] as const;
/** Alternating sides of the path, starting on the left like the reference. */
export const MEMORY_SIDE = [-1, 1, -1, 1, -1] as const;

/** Size of the story's photo frames; on narrow screens they must clear both edges. */
export const STORY_FRAME_SCALE = { landscape: 1, portrait: 0.9 } as const;
/**
 * On wide screens each memory is laid out like an open book: the photograph
 * on one page, its words on the other. This is how far (in world units) the
 * camera looks past the photo to leave that second page free.
 */
const PAGE_OFFSET = 1.3;

export interface CameraKey {
  p: number;
  pos: Vec3;
  look: Vec3;
}

export interface MemoryPlacement {
  position: Vector3;
  /** Point the photo frame turns to face (the camera's focus position). */
  faceTarget: Vector3;
  side: number;
}

export interface CardLayout {
  radius: number;
  /** World position of the featured card once it is pulled toward the viewer. */
  focusPosition: Vector3;
}

export interface World {
  storyCurve: CatmullRomCurve3;
  memories: MemoryPlacement[];
  cards: CardLayout;
  cameraKeys: CameraKey[];
  fov: number;
}

const UP = new Vector3(0, 1, 0);
const toTuple = (v: Vector3): Vec3 => [v.x, v.y, v.z];

function buildMemories(curve: CatmullRomCurve3, portrait: boolean): MemoryPlacement[] {
  const sideDistance = portrait ? 1.15 : 2.1;
  const viewDistance = portrait ? 5.4 : 5.5;
  return MEMORY_T.map((t, i) => {
    const side = MEMORY_SIDE[i];
    const onPath = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new Vector3().crossVectors(tangent, UP).normalize();
    const position = onPath.clone().addScaledVector(normal, side * sideDistance).add(new Vector3(0, 0.9, 0));
    // The photo faces back down the path, angled toward its centre.
    const facing = tangent.clone().multiplyScalar(-0.78).addScaledVector(normal, -side * 0.62).normalize();
    const faceTarget = position.clone().addScaledVector(facing, viewDistance).add(new Vector3(0, 0.15, 0));
    return { position, faceTarget, side };
  });
}

/** Pulls a keyframe away from its look target on portrait screens. */
interface LooseKey {
  p: number;
  pos: readonly number[];
  look: readonly number[];
}

function frame(key: LooseKey, factor: number): CameraKey {
  const pos = new Vector3(key.pos[0], key.pos[1], key.pos[2]);
  const look = new Vector3(key.look[0], key.look[1], key.look[2]);
  const pulled = look.clone().add(pos.sub(look).multiplyScalar(factor));
  return { p: key.p, pos: toTuple(pulled), look: toTuple(look) };
}

function buildCameraKeys(curve: CatmullRomCurve3, memories: MemoryPlacement[], cards: CardLayout, portrait: boolean): CameraKey[] {
  const k = portrait ? 1.32 : 1;
  const kIntro = portrait ? 1.24 : 1;
  /** Narrow screens cannot afford a wide orbit around the cake. */
  const swing = portrait ? 0.2 : 1;
  const [rx, , rz] = ORIGINS.reveal;
  const H = ORIGINS.reasons;
  const F = ORIGINS.finale;

  const intro: CameraKey[] = [
    { p: 0, pos: [0, 0.35, 9.6], look: [0, 0.2, 0] },
    { p: 0.05, pos: [0, 0.3, 8.7], look: [0, 0.2, 0] },
    { p: 0.1, pos: [0, 0.25, 6.4], look: [0, 0.2, 0] },
    { p: 0.135, pos: [0, 0.2, 3.1], look: [0, 0.2, -2] },
  ].map((key) => frame(key, kIntro));

  const reveal: CameraKey[] = [
    { p: 0.153, pos: [0, 0.7, -22], look: [0, 0.9, rz] },
    { p: 0.178, pos: [rx, 1.0, rz + 14], look: [0, 0.9, rz - 1] },
    { p: 0.215, pos: [0, 0.75, rz + 10.5], look: [0, 0.65, rz - 1] },
    { p: 0.258, pos: [3.4 * swing, 0.25, rz + 8.2], look: [0, 0.35, rz] },
    { p: 0.3, pos: [-3.2 * swing, 0.9, rz + 8.4], look: [0, 0.55, rz - 0.5] },
    { p: 0.335, pos: [0, 1.5, rz + 9.5], look: [0, 0.85, rz - 1] },
  ].map((key) => frame(key, k));

  const transitionUp: CameraKey = { p: 0.36, pos: [0, 4.2, rz + 1], look: [0, 1.4, -64] };

  const start = curve.getPointAt(0);
  const story: CameraKey[] = [
    { p: 0.382, pos: [start.x, 1.7, start.z + 5], look: toTuple(curve.getPointAt(0.1).add(new Vector3(0, 0.6, 0))) },
  ];
  memories.forEach((m, i) => {
    const center = BEATS.memoryFocus[i];
    const forward = m.position.clone().sub(m.faceTarget).setY(0).normalize();
    const right = new Vector3().crossVectors(forward, UP).normalize();
    const look = toTuple(
      m.position.clone()
        .addScaledVector(right, portrait ? 0 : -m.side * PAGE_OFFSET)
        .add(new Vector3(0, portrait ? -0.5 : -0.05, 0)),
    );
    const arrive = m.faceTarget.clone();
    const leave = m.faceTarget.clone().lerp(m.position, 0.06);
    story.push({ p: center - MEMORY_DWELL, pos: toTuple(arrive), look });
    story.push({ p: center + MEMORY_DWELL, pos: toTuple(leave), look });
  });
  const end = curve.getPointAt(1);
  story.push({ p: 0.615, pos: [end.x, 1.3, end.z - 1], look: [H[0], H[1], H[2]] });

  const cardCam = cards.focusPosition.clone().add(new Vector3(0, 0.04, portrait ? 6.4 : 4.1));
  const reasons: CameraKey[] = [
    ...[
      { p: 0.64, pos: [0, 1.0, H[2] + 11], look: [H[0], H[1], H[2]] },
      { p: 0.68, pos: [2.2, 1.25, H[2] + 8.6], look: [H[0], H[1], H[2]] },
      { p: 0.715, pos: [-1.8, 0.65, H[2] + 8.2], look: [H[0], H[1], H[2]] },
      { p: 0.745, pos: [0, 0.5, H[2] + 7.6], look: [0, H[1], H[2] + 2] },
    ].map((key) => frame(key, k)),
    { p: 0.775, pos: toTuple(cardCam), look: toTuple(cards.focusPosition) },
    { p: 0.792, pos: toTuple(cardCam.clone().add(new Vector3(0, 0, 0.15))), look: toTuple(cards.focusPosition) },
    { p: 0.812, pos: [0, 3.6, H[2] - 7], look: [0, -0.5, F[2]] },
  ];

  const finale: CameraKey[] = [
    { p: 0.832, pos: [0, 1.45, F[2] + 10], look: [0, -0.3, F[2]] },
    { p: 0.865, pos: [0, 1.1, F[2] + 7.6], look: [0, -0.2, F[2]] },
    { p: 0.91, pos: [0, 1.45, F[2] + 8.2], look: [0, 0.75, F[2]] },
    { p: 1, pos: [0, 1.7, F[2] + 8.6], look: [0, 1.25, F[2]] },
  ].map((key) => frame(key, portrait ? 1.25 : 1));

  return [...intro, ...reveal, transitionUp, ...story, ...reasons, ...finale];
}

export function buildWorld(portrait: boolean): World {
  const storyCurve = new CatmullRomCurve3(
    STORY_POINTS.map((p) => new Vector3(...p)),
    false,
    'centripetal',
  );
  const memories = buildMemories(storyCurve, portrait);
  const radius = portrait ? 2.35 : 3.4;
  const H = ORIGINS.reasons;
  const cards: CardLayout = {
    radius,
    focusPosition: new Vector3(H[0], H[1] + 0.05, H[2] + radius + (portrait ? 0.6 : 0.9)),
  };
  return {
    storyCurve,
    memories,
    cards,
    cameraKeys: buildCameraKeys(storyCurve, memories, cards, portrait),
    fov: portrait ? 50 : 40,
  };
}

const cache = new Map<boolean, World>();

export function getWorld(portrait: boolean): World {
  let world = cache.get(portrait);
  if (!world) {
    world = buildWorld(portrait);
    cache.set(portrait, world);
  }
  return world;
}

/**
 * Maps scroll progress to a parameter (0..1) on curves built through the
 * keyframes, so camera speed between two keys is proportional to scroll.
 */
export function progressToCurveParam(keys: readonly CameraKey[], p: number): number {
  const n = keys.length;
  if (p <= keys[0].p) return 0;
  if (p >= keys[n - 1].p) return 1;
  for (let i = 0; i < n - 1; i++) {
    const a = keys[i].p;
    const b = keys[i + 1].p;
    if (p >= a && p <= b) {
      const local = b === a ? 0 : (p - a) / (b - a);
      return (i + local) / (n - 1);
    }
  }
  return 1;
}
