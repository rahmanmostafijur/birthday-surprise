import { describe, expect, test } from 'vitest';
import type { BufferGeometry } from 'three';
import { createBowGeometry } from '@/lib/geometry/bow';
import { createLotusGeometry, createRoseGeometry } from '@/lib/geometry/flora';
import { createWaxGeometry } from '@/lib/geometry/wax';
import { canPick, nextPick, PICK_WINDOW } from '@/lib/reasonDeck';
import { holdBetween } from '@/lib/reveal';
import { KEY_VIEWPOINTS } from '@/lib/keys';
import { experience, isAway, resetConstellation, resetSecret } from '@/lib/store';

describe('generated geometry', () => {
  // One NaN vertex is enough for bloom to turn the whole screen black.
  test.each<[string, () => BufferGeometry]>([
    ['gift bow', createBowGeometry],
    ['rose', () => createRoseGeometry('high')],
    ['distant rose', () => createRoseGeometry('low')],
    ['lotus', createLotusGeometry],
    ['candle wax', () => createWaxGeometry(0.12, 0.6, 3)],
  ])('%s has only finite vertices and normals', (_, create) => {
    const g = create();
    expect(g.attributes.position.count).toBeGreaterThan(0);
    for (const name of ['position', 'normal'] as const) {
      expect(Array.from(g.attributes[name].array).every(Number.isFinite)).toBe(true);
    }
  });
});

describe('picking up love notes', () => {
  test('takes a note, swaps it, and puts it back', () => {
    expect(nextPick(null, 2)).toBe(2);
    expect(nextPick(2, 4)).toBe(4);
    expect(nextPick(2, 2)).toBeNull();
  });

  test('is only possible while the notes circle the heart', () => {
    expect(canPick(PICK_WINDOW[0] - 0.01)).toBe(false);
    expect(canPick(KEY_VIEWPOINTS.reasons)).toBe(true);
    expect(canPick(PICK_WINDOW[1] + 0.01)).toBe(false);
  });
});

describe('holdBetween', () => {
  test('fades in, holds and fades out', () => {
    expect(holdBetween(0, 0.1, 0.2, 0.8, 0.9)).toBe(0);
    expect(holdBetween(0.15, 0.1, 0.2, 0.8, 0.9)).toBeCloseTo(0.5);
    expect(holdBetween(0.5, 0.1, 0.2, 0.8, 0.9)).toBe(1);
    expect(holdBetween(1, 0.1, 0.2, 0.8, 0.9)).toBe(0);
  });
});

describe('leaving the five chapters', () => {
  test('is away during the constellation and the secret chapter only', () => {
    expect(isAway()).toBe(false);
    experience.constellation.active = true;
    expect(isAway()).toBe(true);
    resetConstellation();
    experience.secret.active = true;
    expect(isAway()).toBe(true);
    resetSecret();
    expect(isAway()).toBe(false);
  });
});
