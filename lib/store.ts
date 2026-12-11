/**
 * Per-frame animation state shared between the GSAP scroll controller, the
 * WebGL scenes and the DOM overlays.
 *
 * This is intentionally a mutable singleton: it is written up to 120 times a
 * second, and routing it through React state would re-render the whole tree
 * on every scroll tick. React components only read it inside animation
 * callbacks (useFrame / gsap.ticker) and mutate refs, never state.
 */

export type Quality = 'high' | 'low';

export interface ExperienceState {
  /** Scroll progress scrubbed by GSAP (smoothed), 0..1. Drives everything. */
  progress: number;
  /** Raw (unsmoothed) scroll progress, 0..1. */
  scroll: number;
  quality: Quality;
  isPortrait: boolean;
  /** 1 normally, ~0.15 with prefers-reduced-motion. Scales ambient motion only. */
  motion: number;
  /** Pointer position in -1..1, used for gentle parallax. */
  pointer: { x: number; y: number };
  /** DOM elements positioned from 3D world points (see ScreenAnchor). */
  anchors: Map<string, HTMLElement>;
}

export const experience: ExperienceState = {
  progress: 0,
  scroll: 0,
  quality: 'high',
  isPortrait: false,
  motion: 1,
  pointer: { x: 0, y: 0 },
  anchors: new Map(),
};

export function registerAnchor(name: string, el: HTMLElement | null): void {
  if (el) experience.anchors.set(name, el);
  else experience.anchors.delete(name);
}
