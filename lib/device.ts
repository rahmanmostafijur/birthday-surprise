import type { Quality } from './store';

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') ?? c.getContext('webgl');
    if (!gl) return false;
    (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Coarse pointer, small screen or few cores → lighter particle budgets. */
export function detectQuality(): Quality {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const cores = navigator.hardwareConcurrency ?? 4;
  return coarse || small || cores <= 4 ? 'low' : 'high';
}

export const isPortraitViewport = (): boolean => window.innerWidth / window.innerHeight < 0.9;

/** Particle / instance budgets per quality tier. */
export const BUDGET = {
  high: { particles: 1400, fireflies: 70, petals: 220, bokeh: 46, confetti: 320, stars: 2600, dpr: 1.75 },
  low: { particles: 520, fireflies: 32, petals: 90, bokeh: 22, confetti: 130, stars: 1200, dpr: 1.4 },
} as const;
