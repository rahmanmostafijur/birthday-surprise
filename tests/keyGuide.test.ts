import { describe, expect, test } from 'vitest';
import { birthdayConfig } from '@/config/birthday';
import { KEY_IDS, KEY_VIEWPOINTS } from '@/lib/keys';
import { isSceneActive } from '@/lib/timeline';

describe('key guide', () => {
  test('"Show me" leads to the chapter each key is hidden in', () => {
    for (const id of KEY_IDS) expect(isSceneActive(KEY_VIEWPOINTS[id], id, 0)).toBe(true);
  });

  test('every key has a name and a hint', () => {
    for (const id of KEY_IDS) {
      expect(birthdayConfig.keys.guide.places[id].name).not.toBe('');
      expect(birthdayConfig.keys.guide.places[id].hint).not.toBe('');
    }
  });
});
