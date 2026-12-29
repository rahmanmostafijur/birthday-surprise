/**
 * How sharply the 3D scene is drawn, and how that adapts to the device.
 * Sharpness comes first: extra resolution is given up before smooth edges,
 * and neither is given up for a small or passing slowdown.
 */
import type { Quality } from './store';

/**
 * Multisampling keeps thin metal edges clean; SMAA is a cheap fallback that
 * leaves them visibly jagged.
 */
export type Antialias = 'msaa' | 'smaa';

export interface RenderQuality {
  dpr: number;
  antialias: Antialias;
  /** Highest resolution still allowed; lowered by each step down, so it cannot see-saw. */
  maxDpr: number;
  /** Lowest resolution ever used on this screen. */
  minDpr: number;
  /** How many more times multisampling may be tried again after being dropped. */
  msaaRetries: number;
}

const DPR_STEP = 0.25;
const MAX_DPR = 2;
/** Dense screens (phones) hide a little softness; below this it shows. */
const DENSE_MIN_DPR = 1.5;
/** Ordinary screens are drawn slightly larger than needed, then shrunk, for finer detail. */
const SUPERSAMPLE = 1.25;
/** Only a rate this low justifies jagged edges. */
const MSAA_MIN_FPS = 40;
const MSAA_RETRIES = 2;

export function initialQuality(tier: Quality, screenDpr: number): RenderQuality {
  const native = Math.min(MAX_DPR, Math.max(1, screenDpr || 1));
  const dpr = tier === 'high' ? Math.max(SUPERSAMPLE, native) : native;
  return {
    dpr,
    antialias: tier === 'high' ? 'msaa' : 'smaa',
    maxDpr: dpr,
    minDpr: Math.min(DENSE_MIN_DPR, native),
    msaaRetries: tier === 'high' ? MSAA_RETRIES : 0,
  };
}

/** Frames are slow: give up resolution first, and smooth edges only if it is really struggling. */
export function stepDown(q: RenderQuality, fps: number): RenderQuality {
  if (q.dpr > q.minDpr) {
    const dpr = Math.max(q.minDpr, q.dpr - DPR_STEP);
    return { ...q, dpr, maxDpr: dpr };
  }
  if (q.antialias === 'msaa' && fps < MSAA_MIN_FPS) return { ...q, antialias: 'smaa' };
  return q;
}

/** Frames are smooth again: bring back whatever a passing slowdown took away. */
export function stepUp(q: RenderQuality): RenderQuality {
  if (q.antialias === 'smaa' && q.msaaRetries > 0) {
    return { ...q, antialias: 'msaa', msaaRetries: q.msaaRetries - 1 };
  }
  return q.dpr < q.maxDpr ? { ...q, dpr: Math.min(q.maxDpr, q.dpr + DPR_STEP) } : q;
}
