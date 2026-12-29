/**
 * Per-frame animation state shared between the GSAP scroll controller, the
 * WebGL scenes and the DOM overlays.
 *
 * This is intentionally a mutable singleton: it is written up to 120 times a
 * second, and routing it through React state would re-render the whole tree
 * on every scroll tick. React components only read it inside animation
 * callbacks (useFrame / gsap.ticker) and mutate refs, never state.
 */

import { CANDLE_COUNT } from './candles';

export type Quality = 'high' | 'low';

export interface ExperienceState {
  /** Scroll progress scrubbed by GSAP (smoothed), 0..1. Drives everything. */
  progress: number;
  /** Raw (unsmoothed) scroll progress, 0..1. */
  scroll: number;
  /** Scroll distance (px) of the whole journey, chapters still closed included. */
  scrollLength: number;
  quality: Quality;
  isPortrait: boolean;
  /** 1 normally, ~0.15 with prefers-reduced-motion. Scales ambient motion only. */
  motion: number;
  /** Pointer position in -1..1, used for gentle parallax. */
  pointer: { x: number; y: number };
  /** DOM elements positioned from 3D world points (see ScreenAnchor). */
  anchors: Map<string, HTMLElement>;
  /** 0..1: how much the whole world is darkened (lights and the DOM veil). */
  dim: number;
  /** Extra golden light added to the hero light (wish celebration). */
  glow: number;
  wish: WishState;
  secret: SecretState;
  constellation: ConstellationState;
  /** Id of the hidden key currently hovered or focused, if any. */
  keyHover: string | null;
}

export interface WishState {
  /** Live blowing strength 0..1: flames lean and flicker. */
  wind: number;
  /** Accumulated breath 0..1: candles go out one by one as it rises. */
  progress: number;
  /** Candles put out by a touch: 0 untouched, 1 out (see lib/candles). */
  candles: Array<{ out: number; /** Where the puff pushes the flame, -1..1. */ direction: number }>;
  /** Golden celebration burst, 0..1. */
  burst: number;
}

/** Beats of the secret-chapter sequence, each 0..1, driven by SecretDirector. */
export interface SecretState {
  /** True while the camera is in the secret world (main chapters hidden). */
  active: boolean;
  keys: number;
  merge: number;
  door: number;
  insert: number;
  open: number;
  flood: number;
  /** Position along the secret camera path, 0..1. */
  cam: number;
  /** The room comes alive (photo light, candles), 0..1. */
  room: number;
  /** The lid of the gift box lifts. */
  gift: number;
  /** The gift photograph rises from the box into its frame. */
  photo: number;
  /** The camera leaves everything else aside for the photograph. */
  closeup: number;
}

const restingSecret = (): SecretState => ({
  active: false, keys: 0, merge: 0, door: 0, insert: 0, open: 0, flood: 0, cam: 0, room: 0, gift: 0, photo: 0, closeup: 0,
});

/** Beats of the memory constellation, each 0..1, driven by ConstellationChapter. */
export interface ConstellationState {
  /** True while the camera is under the constellation's sky (chapters hidden). */
  active: boolean;
  /** The five golden stars appear above the hills. */
  rise: number;
  /** They travel to their places in the heart. */
  gather: number;
  /** The golden line that joins them, drawn from star to star. */
  link: number;
  /** The finished heart glows and beats. */
  heart: number;
  /** Makes room for the open memory beside (or below) the heart. */
  aside: number;
  /** Star hovered, focused or open: 0-4, or null. */
  focus: number | null;
}

const restingConstellation = (): ConstellationState => ({
  active: false, rise: 0, gather: 0, link: 0, heart: 0, aside: 0, focus: null,
});

export const experience: ExperienceState = {
  progress: 0,
  scroll: 0,
  scrollLength: 0,
  quality: 'high',
  isPortrait: false,
  motion: 1,
  pointer: { x: 0, y: 0 },
  anchors: new Map(),
  dim: 0,
  glow: 0,
  wish: { wind: 0, progress: 0, candles: Array.from({ length: CANDLE_COUNT }, () => ({ out: 0, direction: 1 })), burst: 0 },
  secret: restingSecret(),
  constellation: restingConstellation(),
  keyHover: null,
};

export function resetSecret(): void {
  Object.assign(experience.secret, restingSecret());
}

export function registerAnchor(name: string, el: HTMLElement | null): void {
  if (el) experience.anchors.set(name, el);
  else experience.anchors.delete(name);
}

export function resetConstellation(): void {
  Object.assign(experience.constellation, restingConstellation());
}

/** True while the camera has left the five chapters for the constellation or the secret room. */
export const isAway = (): boolean => experience.secret.active || experience.constellation.active;
