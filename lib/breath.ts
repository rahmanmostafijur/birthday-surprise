/**
 * Recognises someone blowing toward the microphone from live audio levels.
 *
 * Blowing produces loud, broadband noise concentrated in low frequencies.
 * The detector first measures the room's background level, then accumulates
 * "breath time" while the level is well above it. Only numeric levels are
 * used; no audio is ever stored.
 */

export interface BreathFrame {
  /** RMS level of the time-domain signal, 0..1. */
  level: number;
  /** Share of spectral energy below ~600 Hz, 0..1. */
  lowRatio: number;
  /** Seconds since the previous frame. */
  dt: number;
}

export interface BreathState {
  /** Instant blowing strength, 0..1 (drives flame flicker). */
  strength: number;
  /** Accumulated breath, 0..1. Candles go out as it rises; 1 = all out. */
  progress: number;
  calibrated: boolean;
}

export const CALIBRATION_SECONDS = 0.4;
/** Seconds of steady blowing needed to put every candle out. */
export const BLOW_SECONDS = 1.1;
const MIN_THRESHOLD = 0.05;
const MIN_LOW_RATIO = 0.3;

export class BreathDetector {
  private floorSum = 0;
  private floorFrames = 0;
  private elapsed = 0;
  private threshold = MIN_THRESHOLD;
  private state: BreathState = { strength: 0, progress: 0, calibrated: false };

  get current(): BreathState {
    return this.state;
  }

  feed({ level, lowRatio, dt }: BreathFrame): BreathState {
    const step = Math.min(Math.max(dt, 0), 0.1);
    if (!this.state.calibrated) {
      this.elapsed += step;
      this.floorSum += level;
      this.floorFrames += 1;
      if (this.elapsed >= CALIBRATION_SECONDS) {
        const floor = this.floorSum / this.floorFrames;
        this.threshold = Math.max(MIN_THRESHOLD, floor * 2.5 + 0.02);
        this.state = { ...this.state, calibrated: true };
      }
      return this.state;
    }

    const over = (level - this.threshold) / (this.threshold * 1.5);
    const raw = Math.min(1, Math.max(0, over));
    const breathy = lowRatio >= MIN_LOW_RATIO;
    // Other loud sounds may make the flames flicker, but only breath puts them out.
    const strength = breathy ? raw : raw * 0.25;
    const progress = breathy && strength > 0.15
      ? Math.min(1, this.state.progress + (step / BLOW_SECONDS) * (0.5 + strength * 0.5))
      : this.state.progress;
    this.state = { strength, progress, calibrated: true };
    return this.state;
  }
}
