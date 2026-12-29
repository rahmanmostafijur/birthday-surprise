import { afterEach, describe, expect, test, vi } from 'vitest';
import { KEY_IDS, collectKey, hasAllKeys, parseKeys, serializeKeys } from '@/lib/keys';
import { BLOW_SECONDS, BreathDetector, CALIBRATION_SECONDS } from '@/lib/breath';
import { activeIndex, resolveCues } from '@/lib/voiceSync';
import { DUCK_EVENT, isMusicDucked, startVoice } from '@/lib/audio';

describe('voice messages and music ducking', () => {
  afterEach(() => vi.unstubAllGlobals());

  function listenForDucks(): boolean[] {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    const events: boolean[] = [];
    target.addEventListener(DUCK_EVENT, (e) => events.push((e as CustomEvent<boolean>).detail));
    return events;
  }

  test('ducks the music while a voice speaks and restores it on release', () => {
    const events = listenForDucks();
    const release = startVoice(() => undefined);
    expect(isMusicDucked()).toBe(true);
    release();
    expect(isMusicDucked()).toBe(false);
    expect(events).toEqual([true, false]);
  });

  test('a second voice stops the first, and the music stays ducked until the second ends', () => {
    const events = listenForDucks();
    let releaseFirst: () => void = () => undefined;
    const stopFirst = vi.fn(() => releaseFirst());
    releaseFirst = startVoice(stopFirst);
    const releaseSecond = startVoice(() => undefined);

    expect(stopFirst).toHaveBeenCalledOnce();
    expect(isMusicDucked()).toBe(true);
    releaseFirst(); // a stale release from the first voice changes nothing
    expect(isMusicDucked()).toBe(true);
    releaseSecond();
    expect(isMusicDucked()).toBe(false);
    expect(events.at(-1)).toBe(false);
  });
});

describe('golden keys', () => {
  test('parses stored progress and ignores unknown or malformed values', () => {
    expect(parseKeys('["story","intro","nope",3]')).toEqual(['intro', 'story']);
    expect(parseKeys('{"intro":true}')).toEqual([]);
    expect(parseKeys('not json')).toEqual([]);
    expect(parseKeys(null)).toEqual([]);
  });

  test('collecting returns a new ordered list and never mutates the input', () => {
    const before = ['finale'] as const;
    const after = collectKey(before, 'intro');
    expect(after).toEqual(['intro', 'finale']);
    expect(before).toEqual(['finale']);
  });

  test('collecting an existing key returns the same list', () => {
    const keys = collectKey([], 'story');
    expect(collectKey(keys, 'story')).toBe(keys);
  });

  test('all five keys unlock the secret', () => {
    const almost = KEY_IDS.slice(0, 4);
    expect(hasAllKeys(almost)).toBe(false);
    expect(hasAllKeys(collectKey(almost, 'finale'))).toBe(true);
  });

  test('serialises round-trip in canonical order', () => {
    expect(parseKeys(serializeKeys(['reasons', 'intro']))).toEqual(['intro', 'reasons']);
  });
});

/** Feeds `seconds` of identical frames at 60 fps. */
function run(d: BreathDetector, seconds: number, level: number, lowRatio = 0.6, noise = 0.55) {
  const frames = Math.ceil(seconds * 60);
  for (let i = 0; i < frames; i++) d.feed({ level, lowRatio, noise, dt: 1 / 60 });
  return d.current;
}

describe('breath detection', () => {
  test('calibrates on the room level before reacting', () => {
    const d = new BreathDetector();
    expect(run(d, CALIBRATION_SECONDS * 0.5, 0.5).calibrated).toBe(false);
    expect(run(d, CALIBRATION_SECONDS, 0.01).calibrated).toBe(true);
  });

  test('quiet rooms never blow the candles out', () => {
    const d = new BreathDetector();
    run(d, CALIBRATION_SECONDS + 0.05, 0.01);
    expect(run(d, 5, 0.02).progress).toBe(0);
  });

  test('a steady breath puts every candle out within a couple of seconds', () => {
    const d = new BreathDetector();
    run(d, CALIBRATION_SECONDS + 0.05, 0.01);
    const s = run(d, BLOW_SECONDS * 2, 0.4);
    expect(s.progress).toBe(1);
    expect(s.strength).toBeGreaterThan(0.9);
  });

  test('loud high-pitched sound (not breath) barely counts', () => {
    const d = new BreathDetector();
    run(d, CALIBRATION_SECONDS + 0.05, 0.01);
    expect(run(d, BLOW_SECONDS, 0.4, 0.05).progress).toBeLessThan(0.5);
  });

  test('a noisy room raises the threshold', () => {
    const d = new BreathDetector();
    run(d, CALIBRATION_SECONDS + 0.05, 0.1);
    expect(run(d, 2, 0.15).progress).toBe(0);
  });
});

describe('voice sync', () => {
  test('uses configured cues when valid', () => {
    expect(resolveCues([10, 20], 30, [0, 4])).toEqual([0, 4]);
  });

  test('ignores cues with the wrong length or order', () => {
    expect(resolveCues([10, 10], 20, [0])).toEqual([0, 10]);
    expect(resolveCues([10, 10], 20, [5, 1])).toEqual([0, 10]);
  });

  test('estimates cues in proportion to line length', () => {
    expect(resolveCues([10, 30], 40)).toEqual([0, 10]);
  });

  test('finds the line being read', () => {
    const cues = [0, 5, 9];
    expect(activeIndex(-1, cues)).toBe(-1);
    expect(activeIndex(4.9, cues)).toBe(0);
    expect(activeIndex(5, cues)).toBe(1);
    expect(activeIndex(99, cues)).toBe(2);
  });
});
