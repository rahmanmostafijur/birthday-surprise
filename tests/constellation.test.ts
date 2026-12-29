import { describe, expect, test } from 'vitest';
import { STAR_ANGLES, STAR_HOMES, buildPath, staggered, starBirthplace, starPosition } from '@/lib/constellation';
import { birthdayConfig } from '@/config/birthday';
import { KEY_IDS } from '@/lib/keys';

describe('constellation layout', () => {
  test('has one star for every memory and every key', () => {
    expect(STAR_ANGLES).toHaveLength(birthdayConfig.story.memories.length);
    expect(STAR_ANGLES).toHaveLength(KEY_IDS.length);
  });

  test('forms a heart: two lobes on top, two sides, one tip at the bottom', () => {
    const [leftLobe, rightLobe, right, tip, left] = STAR_HOMES;
    expect(leftLobe.x).toBeCloseTo(-rightLobe.x);
    expect(leftLobe.y).toBeCloseTo(rightLobe.y);
    expect(left.x).toBeCloseTo(-right.x);
    expect(tip.x).toBeCloseTo(0);
    expect(tip.y).toBeLessThan(right.y);
    expect(right.y).toBeLessThan(rightLobe.y);
  });

  test('the line visits the chapters in order and closes on the first', () => {
    const path = buildPath();
    expect(path.filter((p) => p.star !== null).map((p) => p.star)).toEqual([0, 1, 2, 3, 4, 0]);
    expect(path[0].at).toBe(0);
    expect(path[path.length - 1].at).toBeCloseTo(1);
    for (let i = 1; i < path.length; i++) expect(path[i].at).toBeGreaterThan(path[i - 1].at);
  });

  test('stars travel from the hills to their place in the heart', () => {
    STAR_HOMES.forEach((home, i) => {
      const start = starPosition(i, 0);
      const end = starPosition(i, 1);
      expect(start.x).toBeCloseTo(starBirthplace(i).x);
      expect(start.y).toBeCloseTo(starBirthplace(i).y);
      expect(end.x).toBeCloseTo(home.x);
      expect(end.y).toBeCloseTo(home.y);
    });
  });

  test('staggered beats start in order and all finish', () => {
    expect(staggered(0.2, 0)).toBeGreaterThan(staggered(0.2, 4));
    STAR_ANGLES.forEach((_, i) => {
      expect(staggered(0, i)).toBe(0);
      expect(staggered(1, i)).toBe(1);
    });
  });
});
