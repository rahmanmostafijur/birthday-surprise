import { describe, expect, test } from 'vitest';
import { birthdayConfig } from '@/config/birthday';

/** Every piece of text in the config, except the password she types. */
function collectTexts(value: unknown, key = ''): string[] {
  if (typeof value === 'string') return key === 'password' ? [] : [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) => collectTexts(v, k));
}

const texts = collectTexts(birthdayConfig);

describe('names', () => {
  test('her old name is gone', () => {
    expect(texts.filter((t) => /priya/i.test(t))).toEqual([]);
  });

  test('both names are always spelled the same way', () => {
    const spellings = texts.flatMap((t) => t.match(/\bbou\W?jaa?n\b|\bemon\b/gi) ?? []);
    expect(new Set(spellings)).toEqual(new Set(['Bou-Jaan', 'Emon']));
  });

  test('the love letter is addressed to her and signed by Emon', () => {
    const { salutation, closing, signature, envelopeLabel } = birthdayConfig.letter;
    expect(salutation).toBe('My Dearest Bou-Jaan,');
    expect(envelopeLabel).toBe('For Bou-Jaan');
    expect(`${closing} ${signature}`).toBe('Forever yours, Emon. ❤️');
  });
});
