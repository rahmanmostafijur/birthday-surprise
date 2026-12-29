/**
 * How one birthday candle's flame moves from frame to frame: it leans in moving
 * air and swings back, falters and lets go of the wick, and once it is out the
 * time since then drives its ember and its smoke. Pure, so it can be tested.
 */

/** A flame never vanishes at once, however hard she blows: seconds from full to gone, and back. */
const DYING_SECONDS = 0.55;
const RELIGHT_SECONDS = 0.9;
/** The lean behaves like a soft spring, so a flame overshoots a little and swings back. */
const STIFFNESS = 90;
const DAMPING = 9;
const MAX_STEP = 0.05;

/** The ember glows brightest as the flame leaves it, then cools within this time. */
export const EMBER_SECONDS = 3.2;
const EMBER_COOLING = 1.1;

export interface FlameState {
  /** 1 burning, 0 out. */
  life: number;
  /** Sideways lean: negative to the left, positive to the right. */
  lean: number;
  velocity: number;
  /** Runs faster in moving air; drives the flicker. */
  phase: number;
  /** Seconds since the flame went out, or -1 while it burns. */
  outFor: number;
}

export interface Air {
  /** Strength of the moving air, 0..1. */
  gust: number;
  /** Where it pushes the flame, -1..1. */
  direction: number;
}

export const burning = (phase = 0): FlameState => ({ life: 1, lean: 0, velocity: 0, phase, outFor: -1 });

/** @param target how much of the flame should still be there, 0..1 */
export function stepFlame(flame: FlameState, target: number, air: Air, delta: number): FlameState {
  const dt = Math.min(MAX_STEP, Math.max(0, delta));
  const life = target < flame.life
    ? Math.max(target, flame.life - dt / DYING_SECONDS)
    : Math.min(target, flame.life + dt / RELIGHT_SECONDS);
  const pull = air.gust * air.direction - flame.lean;
  const velocity = (flame.velocity + pull * STIFFNESS * dt) / (1 + DAMPING * dt);
  const isOut = life <= 0;
  return {
    life,
    lean: flame.lean + velocity * dt,
    velocity,
    phase: flame.phase + dt * (2.4 + air.gust * 9),
    outFor: isOut ? (flame.outFor < 0 ? 0 : flame.outFor + dt) : -1,
  };
}

/** Glow of the wick, 0..1: it flares as the flame dies, then cools; moving air fans it. */
export function emberGlow(flame: FlameState, gust: number): number {
  if (flame.outFor < 0) return Math.max(0, 1 - flame.life * 3);
  if (flame.outFor >= EMBER_SECONDS) return 0;
  const cooling = Math.exp(-flame.outFor / EMBER_COOLING) * (1 - flame.outFor / EMBER_SECONDS);
  return Math.min(1, cooling * (1 + gust * 0.4));
}
