/** Small seeded noise helpers for the procedural textures and geometry. */

/** Deterministic PRNG, so everything grown from it looks the same on every visit. */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Noise2D = (x: number, y: number) => number;

/** Smooth value noise (0..1) that repeats every `period` units, so textures tile. */
export function tileableNoise(period: number, seed: number): Noise2D {
  const rnd = mulberry32(seed);
  const grid = Float32Array.from({ length: period * period }, () => rnd());
  const wrap = (v: number): number => ((v % period) + period) % period;
  const at = (x: number, y: number): number => grid[wrap(y) * period + wrap(x)];
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u;
    const bottom = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u;
    return top + (bottom - top) * v;
  };
}

/** Fractal sum of a tileable noise. Doubling frequencies keep it tileable. */
export function fbm(noise: Noise2D, x: number, y: number, octaves: number): number {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let f = 1;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * f, y * f) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    f *= 2;
  }
  return sum / total;
}
