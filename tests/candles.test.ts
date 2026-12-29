import { describe, expect, test } from 'vitest';
import { BreathDetector, CALIBRATION_SECONDS, measureSound } from '@/lib/breath';
import { EMBER_SECONDS, burning, emberGlow, stepFlame, type FlameState } from '@/lib/flame';
import { CANDLE_COUNT, allOut, candleAir, candleLife, nearestLit, touchDirection } from '@/lib/candles';

const cake = (progress = 0, touched: number[] = []) => ({
  progress,
  wind: 0,
  candles: Array.from({ length: CANDLE_COUNT }, (_, i) => ({ out: touched.includes(i) ? 1 : 0, direction: 1 })),
});
const everyCandle = Array.from({ length: CANDLE_COUNT }, (_, i) => i);

describe('candles', () => {
  test('a touch puts out one candle and leaves the others burning', () => {
    const wish = cake(0, [2]);
    expect(everyCandle.map((i) => candleLife(i, wish))).toEqual(everyCandle.map((i) => (i === 2 ? 0 : 1)));
    expect(allOut(wish)).toBe(false);
  });

  test('all of them are out after touching each, after a full breath, or a mix of both', () => {
    expect(allOut(cake(0, everyCandle))).toBe(true);
    expect(allOut(cake(1))).toBe(true);
    const halfBlown = cake(0.5);
    const left = everyCandle.filter((i) => candleLife(i, halfBlown) > 0);
    expect(left.length).toBeGreaterThan(0);
    expect(left.length).toBeLessThan(CANDLE_COUNT);
    expect(allOut(cake(0.5, left))).toBe(true);
  });

  test('her breath parts at the cake, and a touch blows away from the finger', () => {
    const blowing = { ...cake(), wind: 0.8 };
    expect(candleAir(1, blowing, 0.9).direction).toBeGreaterThan(0);
    expect(candleAir(4, blowing, -0.9).direction).toBeLessThan(0);
    expect(touchDirection(100, 60)).toBe(1);
    expect(touchDirection(60, 100)).toBe(-1);
  });

  test('a touch stirs the other flames only a little', () => {
    const wish = { ...cake(), candles: everyCandle.map((i) => ({ out: i === 2 ? 0.5 : 0, direction: -1 })) };
    expect(candleAir(2, wish, 1)).toEqual({ gust: 0.95, direction: -1 });
    expect(candleAir(3, wish, 1).gust).toBeCloseTo(0.3);
  });

  test('a touch finds the nearest candle that still burns', () => {
    const points = everyCandle.map((i) => ({ x: i * 10, y: 0 }));
    expect(nearestLit(points, cake(), 21, 4)).toBe(2);
    expect(nearestLit(points, cake(0, [2]), 21, 4)).toBe(3);
    expect(nearestLit(points, cake(0, everyCandle), 21, 4)).toBeNull();
  });
});

describe('a flame going out', () => {
  const still = { gust: 0, direction: 1 };
  const run = (flame: FlameState, seconds: number, target: number, air = still): FlameState =>
    Array.from({ length: Math.round(seconds * 60) }).reduce<FlameState>((f) => stepFlame(f, target, air, 1 / 60), flame);

  test('leans with the air, and stands up again when it stops', () => {
    const bent = run(burning(), 1, 1, { gust: 0.8, direction: -1 });
    expect(bent.lean).toBeCloseTo(-0.8, 1);
    expect(run(bent, 1.5, 1).lean).toBeCloseTo(0, 1);
  });

  test('never vanishes at once, but is completely gone in the end', () => {
    expect(run(burning(), 0.2, 0).life).toBeGreaterThan(0.4);
    expect(run(burning(), 1, 0).life).toBe(0);
  });

  test('leaves an ember that cools and disappears', () => {
    const justOut = run(burning(), 0.6, 0);
    expect(justOut.outFor).toBeGreaterThanOrEqual(0);
    expect(emberGlow(justOut, 0)).toBeGreaterThan(0.8);
    expect(emberGlow(run(justOut, 1.2, 0), 0)).toBeLessThan(0.4);
    expect(emberGlow(run(justOut, EMBER_SECONDS, 0), 0)).toBe(0);
    expect(emberGlow(burning(), 0)).toBe(0);
  });

  test('can be lit again if she leaves before the last one is out', () => {
    expect(run(run(burning(), 2, 0), 1.2, 1)).toMatchObject({ life: 1, outFor: -1 });
  });
});

describe('telling a breath from other sounds', () => {
  const frame = { lowRatio: 0.7, noise: 0.55, dt: 1 / 60 };
  const feed = (d: BreathDetector, seconds: number, level: number, over: Partial<typeof frame> = {}): void => {
    for (let i = 0; i < seconds * 60; i++) d.feed({ ...frame, ...over, level });
  };
  const listening = (): BreathDetector => {
    const d = new BreathDetector();
    feed(d, CALIBRATION_SECONDS + 0.05, 0.004);
    return d;
  };

  test('voices and music never put the candles out, however loud', () => {
    const d = listening();
    feed(d, 20, 0.6, { noise: 0.25 });
    expect(d.current.progress).toBe(0);
  });

  test('short noises such as claps do not count', () => {
    const d = listening();
    for (let i = 0; i < 20; i++) {
      feed(d, 0.12, 0.6);
      feed(d, 0.3, 0.004);
    }
    expect(d.current.progress).toBe(0);
  });

  test('a quiet laptop microphone still hears a breath', () => {
    const d = listening();
    feed(d, 3.5, 0.045);
    expect(d.current.progress).toBe(1);
  });

  test('blowing before the room was measured works after the first pause', () => {
    const d = new BreathDetector();
    feed(d, 1, 0.15);
    feed(d, 0.6, 0.004);
    feed(d, 2.2, 0.15);
    expect(d.current.progress).toBe(1);
  });

  test('measures noise as noise and voices as voices', () => {
    const rate = 48000;
    const size = 2048;
    let seed = 1;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    };
    /** Spectrum in dB, as the browser's analyser gives it. */
    const spectrum = (samples: Float32Array): Float32Array => Float32Array.from({ length: size / 2 }, (_, k) => {
      let re = 0;
      let im = 0;
      samples.forEach((s, n) => {
        const w = 0.42 - 0.5 * Math.cos((2 * Math.PI * n) / size) + 0.08 * Math.cos((4 * Math.PI * n) / size);
        re += s * w * Math.cos((2 * Math.PI * k * n) / size);
        im -= s * w * Math.sin((2 * Math.PI * k * n) / size);
      });
      return 20 * Math.log10(Math.hypot(re, im) / size + 1e-9);
    });
    const hiss = Float32Array.from({ length: size }, random);
/** Like a sung vowel: a pitch with all its overtones. */
    const voice = Float32Array.from({ length: size }, (_, n) =>
      Array.from({ length: 20 }, (__, h) => Math.sin((2 * Math.PI * 180 * (h + 1) * n) / rate) / (h + 1)).reduce((a, b) => a + b, 0));
    expect(measureSound(hiss, spectrum(hiss), rate).noise).toBeGreaterThan(0.45);
    expect(measureSound(voice, spectrum(voice), rate).noise).toBeLessThan(0.4);
  });
});
