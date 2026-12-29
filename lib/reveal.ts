import { range, smoothstep } from './timeline';

/** Trapezoid: fades in over [a, b], holds, fades out over [c, d]. */
export const holdBetween = (p: number, a: number, b: number, c: number, d: number): number =>
  smoothstep(Math.min(range(p, a, b), 1 - range(p, c, d)));
