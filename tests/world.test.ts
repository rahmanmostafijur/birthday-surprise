import { describe, expect, test } from 'vitest';
import { buildWorld, progressToCurveParam } from '@/lib/world';
import { BEATS } from '@/lib/timeline';

describe.each([false, true])('world (portrait=%s)', (portrait) => {
  const world = buildWorld(portrait);

  test('camera keys are strictly ordered from 0 to 1', () => {
    const ps = world.cameraKeys.map((k) => k.p);
    expect(ps[0]).toBe(0);
    expect(ps[ps.length - 1]).toBe(1);
    for (let i = 1; i < ps.length; i++) expect(ps[i]).toBeGreaterThan(ps[i - 1]);
  });

  test('places one memory per story beat, alternating sides', () => {
    expect(world.memories).toHaveLength(BEATS.memoryFocus.length);
    world.memories.forEach((m, i) => {
      if (i > 0) expect(m.side).toBe(-world.memories[i - 1].side);
    });
  });

  test('camera keeps a readable distance from each memory', () => {
    world.memories.forEach((m) => {
      const d = m.position.distanceTo(m.faceTarget);
      expect(d).toBeGreaterThan(3.5);
      expect(d).toBeLessThan(6);
    });
  });
});

describe('progressToCurveParam', () => {
  const keys = [
    { p: 0, pos: [0, 0, 0], look: [0, 0, 0] },
    { p: 0.5, pos: [0, 0, 0], look: [0, 0, 0] },
    { p: 1, pos: [0, 0, 0], look: [0, 0, 0] },
  ] as const;

  test('maps keyframe progress to evenly spaced curve params', () => {
    expect(progressToCurveParam(keys, 0)).toBe(0);
    expect(progressToCurveParam(keys, 0.25)).toBeCloseTo(0.25);
    expect(progressToCurveParam(keys, 0.5)).toBeCloseTo(0.5);
    expect(progressToCurveParam(keys, 2)).toBe(1);
  });
});

describe('storybook pages', () => {
  test('wide screens leave the page beside each photo free; tall screens centre it', () => {
    const lookOffset = (portrait: boolean): number[] => {
      const world = buildWorld(portrait);
      return world.memories.map((m, i) => {
        const key = world.cameraKeys.find((k) => k.p > BEATS.memoryFocus[i]);
        return key ? Math.hypot(key.look[0] - m.position.x, key.look[2] - m.position.z) : NaN;
      });
    };
    lookOffset(false).forEach((d) => expect(d).toBeGreaterThan(1));
    lookOffset(true).forEach((d) => expect(d).toBeCloseTo(0));
  });
});
