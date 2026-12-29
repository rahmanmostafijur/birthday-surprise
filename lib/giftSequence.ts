/**
 * Timing (seconds) of the gift in the secret chapter, from her click to the
 * last words: the box opens, the photograph rises into its frame, she has a
 * moment alone with it, and only then does the letter begin.
 */

const BOX_OPENS = 2.6;
/** The photograph leaves the box while the last of the lid is still moving. */
const PHOTO_AT = 1.9;
const PHOTO_TAKES = 3.8;
/** Nothing but the photograph. */
const ALONE = 3.6;
/** The camera eases back to make room for the letter. */
const STEP_BACK = 2.6;
const LINE_PAUSE = 0.35;

export interface GiftSchedule {
  box: { at: number; takes: number };
  photo: { at: number; takes: number };
  stepBack: { at: number; takes: number };
  /** The empty sheet of paper. */
  paper: number;
  lines: Array<{ at: number; takes: number }>;
  final: number;
}

/** @param writing how long each line of the letter takes to write, in seconds */
export function giftSchedule(writing: readonly number[]): GiftSchedule {
  const stepBack = PHOTO_AT + PHOTO_TAKES + ALONE;
  const paper = stepBack + STEP_BACK * 0.7;
  const firstLine = paper + 1.3;
  const lines = writing.map((takes, i) => ({
    at: writing.slice(0, i).reduce((sum, t) => sum + t + LINE_PAUSE, firstLine),
    takes,
  }));
  const last = lines[lines.length - 1];
  return {
    box: { at: 0, takes: BOX_OPENS },
    photo: { at: PHOTO_AT, takes: PHOTO_TAKES },
    stepBack: { at: stepBack, takes: STEP_BACK },
    paper,
    lines,
    final: (last ? last.at + last.takes : firstLine) + 1,
  };
}
