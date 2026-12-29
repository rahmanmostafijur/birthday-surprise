import { describe, expect, test } from 'vitest';
import { giftSchedule } from '@/lib/giftSequence';
import { experience, resetSecret } from '@/lib/store';

describe('the gift in the secret chapter', () => {
  const plan = giftSchedule([1, 2, 3]);
  const photoEnd = plan.photo.at + plan.photo.takes;

  test('the box is fully open before the photograph is in place', () => {
    expect(plan.box.at + plan.box.takes).toBeLessThan(photoEnd);
  });

  test('she has a quiet moment with the photograph before anything of the letter appears', () => {
    expect(plan.stepBack.at - photoEnd).toBeGreaterThanOrEqual(3);
    expect(plan.paper).toBeGreaterThan(plan.stepBack.at);
    expect(plan.lines[0].at).toBeGreaterThan(plan.paper);
  });

  test('the lines follow one another, and the final words come last', () => {
    plan.lines.slice(1).forEach((line, i) => {
      expect(line.at).toBeGreaterThan(plan.lines[i].at + plan.lines[i].takes);
    });
    expect(plan.final).toBeGreaterThan(plan.lines[2].at + plan.lines[2].takes);
  });

  test('leaving the chapter closes the gift again', () => {
    Object.assign(experience.secret, { active: true, gift: 1, photo: 1, closeup: 1 });
    resetSecret();
    expect(experience.secret).toMatchObject({ active: false, gift: 0, photo: 0, closeup: 0 });
  });
});
