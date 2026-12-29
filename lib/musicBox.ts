/**
 * A tiny WebAudio "music box" used when the configured song file is missing.
 * It plays the (public-domain) Happy Birthday melody with soft bell tones.
 */

const NOTE: Record<string, number> = {
  G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
};

// [note, beats] in 3/4.
const MELODY: ReadonlyArray<readonly [string, number]> = [
  ['G4', 0.75], ['G4', 0.25], ['A4', 1], ['G4', 1], ['C5', 1], ['B4', 2],
  ['G4', 0.75], ['G4', 0.25], ['A4', 1], ['G4', 1], ['D5', 1], ['C5', 2],
  ['G4', 0.75], ['G4', 0.25], ['G5', 1], ['E5', 1], ['C5', 1], ['B4', 1], ['A4', 2],
  ['F5', 0.75], ['F5', 0.25], ['E5', 1], ['C5', 1], ['D5', 1], ['C5', 3],
];

const BEAT_SECONDS = 0.62;
const LOOKAHEAD_SECONDS = 0.35;
const LOOP_REST_BEATS = 3;

export interface MusicBox {
  /** Call during a tap or click: lets `play` make sound later, outside that gesture. */
  unlock: () => void;
  play: () => Promise<void>;
  pause: () => void;
  setVolume: (v: number) => void;
  dispose: () => void;
}

export function createMusicBox(volume = 0.5): MusicBox {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;

  // Gentle feedback delay for a little shimmer and space.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.31;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  master.connect(ctx.destination);
  master.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(ctx.destination);

  let index = 0;
  let nextTime = 0;
  let timer: number | undefined;
  let target = volume;

  function bell(freq: number, at: number): void {
    const partials: Array<[number, number]> = [[1, 0.6], [2, 0.18], [3.01, 0.07]];
    partials.forEach(([mult, amp]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(amp * 0.22, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.9 / mult);
      osc.connect(gain);
      gain.connect(master);
      osc.start(at);
      osc.stop(at + 2);
    });
  }

  function schedule(): void {
    while (nextTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
      const [name, beats] = MELODY[index];
      bell(NOTE[name], nextTime);
      nextTime += beats * BEAT_SECONDS;
      index += 1;
      if (index >= MELODY.length) {
        index = 0;
        nextTime += LOOP_REST_BEATS * BEAT_SECONDS;
      }
    }
  }

  return {
    unlock() {
      void ctx.resume().catch(() => undefined);
    },
    async play() {
      await ctx.resume();
      if (timer === undefined) {
        nextTime = ctx.currentTime + 0.1;
        timer = window.setInterval(schedule, 100);
        schedule();
      }
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.8);
    },
    pause() {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
      window.clearInterval(timer);
      timer = undefined;
      index = 0;
    },
    setVolume(v: number) {
      target = v;
      if (timer === undefined) return;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.6);
    },
    dispose() {
      window.clearInterval(timer);
      void ctx.close();
    },
  };
}
