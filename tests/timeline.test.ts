import { describe, expect, test } from 'vitest';
import { BEATS, SCENES, bell, memoryFocus, range, sceneWeight } from '@/lib/timeline';

describe('timeline helpers', () => {
  test('range clamps and normalises', () => {
    expect(range(0.5, 0, 1)).toBe(0.5);
    expect(range(-1, 0, 1)).toBe(0);
    expect(range(2, 0, 1)).toBe(1);
  });

  test('bell peaks at its centre and is zero outside', () => {
    expect(bell(0.5, 0, 0.5, 1)).toBe(1);
    expect(bell(1.2, 0, 0.5, 1)).toBe(0);
    expect(bell(0.25, 0, 0.5, 1)).toBeCloseTo(0.5);
  });

  test('scene weight is full inside the scene and zero outside', () => {
    expect(sceneWeight(0.25, 'reveal')).toBe(1);
    expect(sceneWeight(0.9, 'reveal')).toBe(0);
    expect(sceneWeight(0, 'intro')).toBe(1);
    expect(sceneWeight(1, 'finale')).toBe(1);
  });
});

describe('story beats', () => {
  test('each memory is in focus at its beat', () => {
    BEATS.memoryFocus.forEach((p, i) => {
      expect(memoryFocus(p)).toEqual({ index: i, strength: 1 });
    });
  });

  test('memory beats live inside the story scene', () => {
    const [a, b] = SCENES.story;
    BEATS.memoryFocus.forEach((p) => {
      expect(p).toBeGreaterThan(a);
      expect(p).toBeLessThan(b);
    });
  });

  test('scenes are ordered and overlap for seamless transitions', () => {
    const order = [SCENES.intro, SCENES.reveal, SCENES.story, SCENES.reasons, SCENES.finale];
    for (let i = 1; i < order.length; i++) {
      expect(order[i][0]).toBeLessThan(order[i - 1][1]);
      expect(order[i][0]).toBeGreaterThan(order[i - 1][0]);
    }
  });
});
