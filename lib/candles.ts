import type { Object3D } from 'three';
import type { Air } from './flame';
import type { WishState } from './store';

/**
 * The candles on the cake. They go out one by one as `wish.progress` rises (a
 * breath), and each one can also be put out by a touch (`wish.candles`).
 */

export const CANDLE_COUNT = 7;
/** Order in which a breath puts them out (index → turn), so it feels natural, not sequential. */
const OUT_ORDER = [6, 2, 4, 0, 5, 1, 3];
/** How much more breath a flame takes from faltering to going out. */
const FADE = 0.12;
/** A touched flame first bends away, then dies: the share of its time spent bending. */
const BEND = 0.4;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 1 burning, 0 out. */
export function candleLife(index: number, wish: Pick<WishState, 'progress' | 'candles'>): number {
  const threshold = (OUT_ORDER[index] / CANDLE_COUNT) * 0.88;
  const byBreath = 1 - clamp01((wish.progress - threshold) / FADE);
  const byTouch = 1 - clamp01((wish.candles[index].out - BEND) / (1 - BEND));
  return Math.min(byBreath, byTouch);
}

/** The puff of a touch: it rises quickly, holds, and is over when the candle is out. */
function puff(out: number): number {
  if (out <= 0 || out >= 1) return 0;
  return Math.min(1, out / (BEND * 0.6)) * Math.min(1, (1 - out) / 0.2);
}

/** A touch also stirs the flames beside it, without putting them out. */
const STIR = 0.3;

/**
 * The air moving at one flame. A microphone hears how hard she blows, not from
 * where: her breath comes from in front of the cake, so it parts there and
 * pushes the flames outwards. The puff of a touch comes from her finger.
 *
 * @param side where the candle stands on the cake: -1 left, 1 right
 */
export function candleAir(index: number, wish: Pick<WishState, 'wind' | 'candles'>, side: number): Air {
  const breath: Air = { gust: wish.wind, direction: (side < 0 ? -1 : 1) * (0.35 + Math.abs(side) * 0.65) };
  return wish.candles.reduce<Air>((strongest, candle, i) => {
    const gust = puff(candle.out) * (i === index ? 0.95 : STIR);
    return gust > strongest.gust ? { gust, direction: candle.direction } : strongest;
  }, breath);
}

const indices = Array.from({ length: CANDLE_COUNT }, (_, i) => i);

/** How brightly each flame burns right now; written by the flames, read by the lights. */
export const flameLight: number[] = indices.map(() => 1);

/** Light the candles still give together, 0..1. */
export const candlelight = (): number => flameLight.reduce((sum, light) => sum + light, 0) / CANDLE_COUNT;

export const allOut = (wish: Pick<WishState, 'progress' | 'candles'>): boolean => indices.every((i) => candleLife(i, wish) === 0);

interface ScreenPoint {
  x: number;
  y: number;
}

/** The burning, untouched candle closest to a touch, or null when none is left. */
export function nearestLit(points: readonly ScreenPoint[], wish: Pick<WishState, 'progress' | 'candles'>, x: number, y: number): number | null {
  const lit = indices.filter((i) => points[i] && wish.candles[i].out === 0 && candleLife(i, wish) > 0);
  if (lit.length === 0) return null;
  const distance = (i: number): number => Math.hypot(points[i].x - x, points[i].y - y);
  return lit.reduce((best, i) => (distance(i) < distance(best) ? i : best));
}

/** Which way a touch blows: from the finger across the flame, never quite straight up. */
export function touchDirection(flameX: number, touchX: number): number {
  const across = Math.min(1, Math.max(-1, (flameX - touchX) / 24));
  return Math.abs(across) < 0.45 ? (across < 0 ? -0.45 : 0.45) : across;
}

/**
 * Links the 3D flames to the touch target that WishController renders and
 * CandleProjector keeps over them, like the hidden keys (see keyRegistry).
 */
export const candleTarget: { flames: Map<number, Object3D>; points: ScreenPoint[]; button: HTMLButtonElement | null; isOffered: boolean } = {
  flames: new Map(),
  points: [],
  button: null,
  isOffered: false,
};
