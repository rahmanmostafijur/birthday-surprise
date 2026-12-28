/**
 * Maps playback time of a voice recording to the line of text being read,
 * so the letter can follow along with the voice.
 */

/**
 * Start time of each line. Uses the configured cues when they are valid,
 * otherwise splits the duration in proportion to each line's length.
 */
export function resolveCues(lengths: readonly number[], duration: number, cues?: readonly number[]): number[] {
  const n = lengths.length;
  if (n === 0) return [];
  const valid = cues
    && cues.length === n
    && cues.every((c, i) => Number.isFinite(c) && c >= 0 && (i === 0 || c >= cues[i - 1]));
  if (valid) return [...cues];
  if (!Number.isFinite(duration) || duration <= 0) return lengths.map(() => 0);
  const total = lengths.reduce((s, l) => s + Math.max(1, l), 0);
  let acc = 0;
  return lengths.map((l) => {
    const start = (acc / total) * duration;
    acc += Math.max(1, l);
    return start;
  });
}

/** Index of the line being read at `time` (-1 before the first cue). */
export function activeIndex(time: number, cues: readonly number[]): number {
  let index = -1;
  for (let i = 0; i < cues.length; i++) {
    if (time >= cues[i]) index = i;
    else break;
  }
  return index;
}
