/**
 * Recognises someone blowing toward the microphone from live audio levels.
 *
 * Blowing is steady, loud noise that is strongest at low frequencies. Speech
 * and music are made of separate tones, hisses are high, and claps are short.
 * The detector learns the room's background level, then accumulates "breath
 * time" while such noise is well above it. Only numeric levels are used; no
 * audio is ever stored.
 */

export interface BreathFrame {
  /** RMS level of the time-domain signal, 0..1. */
  level: number;
  /** Share of the sound's energy below ~600 Hz, 0..1. */
  lowRatio: number;
  /** How noise-like the sound is: 0 for pure tones, about 0.5 for even noise. */
  noise: number;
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
/** Low enough for a quiet laptop microphone. */
const MIN_THRESHOLD = 0.02;
const MIN_LOW_RATIO = 0.12;
/** Recorded breath and wind measure 0.46-0.62; voices and music mostly far less. */
const MIN_NOISE = 0.455;
/** Evens out single readings of the noise. */
const NOISE_SMOOTHING_SECONDS = 0.08;
/** Shorter noises (a clap, a cough, the "s" in a word) do not count. */
const STEADY_SECONDS = 0.35;
/** No room is louder than this: whoever is already blowing must not count as background. */
const MAX_FLOOR = 0.06;
/** How fast the background level follows when the room turns out to be quieter. */
const FLOOR_FALL_RATE = 6;

const thresholdFor = (floor: number): number => Math.max(MIN_THRESHOLD, floor * 2.5 + 0.015);

export class BreathDetector {
  private floor = 0;
  private floorFrames = 0;
  private elapsed = 0;
  private steady = 0;
  private noise = 0;
  private state: BreathState = { strength: 0, progress: 0, calibrated: false };

  get current(): BreathState {
    return this.state;
  }

  feed({ level, lowRatio, noise, dt }: BreathFrame): BreathState {
    const step = Math.min(Math.max(dt, 0), 0.1);
    if (!this.state.calibrated) {
      this.elapsed += step;
      this.floorFrames += 1;
      this.floor += (level - this.floor) / this.floorFrames;
      if (this.elapsed >= CALIBRATION_SECONDS) {
        this.floor = Math.min(MAX_FLOOR, this.floor);
        this.state = { ...this.state, calibrated: true };
      }
      return this.state;
    }
    // She may have been blowing already while the room was measured: the first pause corrects it.
    if (level < this.floor) this.floor += (level - this.floor) * Math.min(1, step * FLOOR_FALL_RATE);

    const threshold = thresholdFor(this.floor);
    const raw = Math.min(1, Math.max(0, (level - threshold) / (threshold * 1.5)));
    this.noise += (noise - this.noise) * Math.min(1, step / NOISE_SMOOTHING_SECONDS);
    const isBreath = lowRatio >= MIN_LOW_RATIO && this.noise >= MIN_NOISE;
    // Other loud sounds may make the flames flicker, but only breath puts them out.
    const strength = isBreath ? raw : raw * 0.25;
    const isBlowing = isBreath && strength > 0.15;
    // A dropped frame or two does not break a breath.
    this.steady = isBlowing ? Math.min(STEADY_SECONDS * 1.3, this.steady + step) : Math.max(0, this.steady - step * 4);
    const progress = isBlowing && this.steady >= STEADY_SECONDS
      ? Math.min(1, this.state.progress + (step / BLOW_SECONDS) * (0.5 + strength * 0.5))
      : this.state.progress;
    this.state = { strength, progress, calibrated: true };
    return this.state;
  }
}

const LOW_HZ = 600;
/** Below this there is only the rumble and hum of the microphone itself. */
const RUMBLE_HZ = 30;
/** The noise is judged in narrow bands, because a breath on the microphone falls off steeply with pitch. */
const NOISE_RANGE_HZ = [80, 3000] as const;
const BAND_HZ = 280;
const SILENCE_DB = -140;

/** Spectral flatness: the geometric mean of the power over its plain mean. */
function flatness(db: Float32Array): number {
  let sumDb = 0;
  let sumPower = 0;
  for (const value of db) {
    const v = Math.max(SILENCE_DB, value);
    sumDb += v;
    sumPower += 10 ** (v / 10);
  }
  return 10 ** (sumDb / db.length / 10) / (sumPower / db.length);
}

function noisiness(spectrumDb: Float32Array, hzPerBin: number): number {
  const size = Math.max(4, Math.round(BAND_HZ / hzPerBin));
  const end = Math.min(spectrumDb.length, NOISE_RANGE_HZ[1] / hzPerBin);
  let sum = 0;
  let bands = 0;
  for (let i = Math.ceil(NOISE_RANGE_HZ[0] / hzPerBin); i + size <= end; i += size) {
    sum += flatness(spectrumDb.subarray(i, i + size));
    bands += 1;
  }
  return bands > 0 ? sum / bands : 0;
}

/** Reduces one analyser reading (samples, and spectrum in dB) to the three numbers the detector needs. */
export function measureSound(samples: Float32Array, spectrumDb: Float32Array, sampleRate: number): Omit<BreathFrame, 'dt'> {
  let squares = 0;
  for (const s of samples) squares += s * s;

  const hzPerBin = sampleRate / 2 / spectrumDb.length;
  let total = 0;
  let low = 0;
  spectrumDb.forEach((value, i) => {
    const hz = i * hzPerBin;
    if (hz < RUMBLE_HZ) return;
    const power = 10 ** (Math.max(SILENCE_DB, value) / 10);
    total += power;
    if (hz <= LOW_HZ) low += power;
  });
  return {
    level: Math.sqrt(squares / samples.length),
    lowRatio: total > 0 ? low / total : 0,
    noise: noisiness(spectrumDb, hzPerBin),
  };
}
