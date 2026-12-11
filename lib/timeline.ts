/**
 * The whole experience is driven by ONE scroll progress value (0 → 1),
 * scrubbed by a GSAP ScrollTrigger master timeline. Every scene derives its
 * local animation state from that value through the beats defined here, so
 * camera, lights, objects and DOM overlays can never drift out of sync.
 */

export type Range = readonly [number, number];

export const SCENES = {
  intro: [0.0, 0.17],
  reveal: [0.14, 0.375],
  story: [0.34, 0.635],
  reasons: [0.6, 0.815],
  finale: [0.78, 1.0],
} as const satisfies Record<string, Range>;

export type SceneKey = keyof typeof SCENES;

export const BEATS = {
  // Scene 1: the locked heart
  introUi: [0.025, 0.07],
  heartGlow: [0.02, 0.085],
  shackleOpen: [0.07, 0.105],
  heartSplit: [0.095, 0.14],
  burst: [0.1, 0.16],
  flash: [0.125, 0.175],
  // Scene 2: reveal
  revealTitle: [0.155, 0.215],
  revealUi: [0.33, 0.36],
  // Scene 3: our story
  storyHeading: [0.355, 0.395],
  memoryFocus: [0.405, 0.45, 0.495, 0.54, 0.585],
  // Scene 4: reasons
  reasonsHeading: [0.625, 0.66],
  reasonsOrbit: [0.62, 0.745],
  cardFocus: [0.73, 0.775],
  // Scene 5: finale
  ribbonGlow: [0.83, 0.865],
  lidOpen: [0.855, 0.905],
  letter: [0.9, 0.945],
  cta: [0.94, 0.97],
} as const;

/** Half-width of the scroll window during which a memory is "in focus". */
export const MEMORY_DWELL = 0.014;

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Normalised position of `p` inside [a, b], clamped to 0..1. */
export function range(p: number, a: number, b: number): number {
  if (b === a) return p >= b ? 1 : 0;
  return clamp01((p - a) / (b - a));
}

export function beat(p: number, r: Range): number {
  return range(p, r[0], r[1]);
}

export const smoothstep = (t: number): number => t * t * (3 - 2 * t);

export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

export const easeInCubic = (t: number): number => t * t * t;

/** 0 outside [a, b], rising to 1 at `peak`, smooth on both sides. */
export function bell(p: number, a: number, peak: number, b: number): number {
  if (p <= a || p >= b) return 0;
  return p < peak ? smoothstep(range(p, a, peak)) : smoothstep(1 - range(p, peak, b));
}

/** Visibility weight of a scene: 1 inside, fading at the edges. */
export function sceneWeight(p: number, key: SceneKey, fade = 0.02): number {
  const [a, b] = SCENES[key];
  const fadeIn = a <= 0 ? 1 : range(p, a, a + fade);
  const fadeOut = b >= 1 ? 1 : 1 - range(p, b - fade, b);
  return Math.min(fadeIn, fadeOut);
}

export function isSceneActive(p: number, key: SceneKey, margin = 0.01): boolean {
  const [a, b] = SCENES[key];
  return p >= a - margin && p <= b + margin;
}

/** Index of the memory in focus (or -1) and its focus strength 0..1. */
export function memoryFocus(p: number): { index: number; strength: number } {
  let best = -1;
  let strength = 0;
  BEATS.memoryFocus.forEach((center, i) => {
    const s = bell(p, center - MEMORY_DWELL * 2.2, center, center + MEMORY_DWELL * 2.2);
    if (s > strength) {
      strength = s;
      best = i;
    }
  });
  return { index: best, strength };
}
