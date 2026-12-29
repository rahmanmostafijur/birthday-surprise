import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { KEY_IDS, KEY_VIEWPOINTS, chapterEnd, nextKey, type KeyId } from '@/lib/keys';
import { BEATS, isSceneActive } from '@/lib/timeline';
import { PAUSE_MS, continuesVisit } from '@/lib/visit';

const upTo = (n: number): readonly KeyId[] => KEY_IDS.slice(0, n);

describe('every chapter waits for its key', () => {
  test('keys are found in the order of the chapters', () => {
    KEY_IDS.forEach((id, i) => expect(nextKey(upTo(i))).toBe(id));
    expect(nextKey(KEY_IDS)).toBeNull();
  });

  test('a chapter ends after its own key and before the next chapter begins', () => {
    for (const [i, id] of KEY_IDS.entries()) {
      if (i === 0) continue;
      const end = chapterEnd(upTo(i));
      expect(end).toBeGreaterThan(KEY_VIEWPOINTS[id]);
      const next = KEY_IDS[i + 1];
      if (next) expect(isSceneActive(end, next, 0)).toBe(false);
    }
  });

  test('all five memories can be seen before the story key is found', () => {
    expect(chapterEnd(upTo(2))).toBeGreaterThan(Math.max(...BEATS.memoryFocus));
  });

  test('the gift and the secret chapter wait for the last key', () => {
    expect(chapterEnd(upTo(4))).toBeLessThan(BEATS.cta[0]);
    expect(chapterEnd(KEY_IDS)).toBe(1);
  });
});

describe('a new visit starts from the beginning', () => {
  test('only a refresh within a short pause continues', () => {
    expect(continuesVisit('reload', 1000, 2000)).toBe(true);
    expect(continuesVisit('navigate', 1000, 2000)).toBe(false);
    expect(continuesVisit('reload', 1000, 1000 + PAUSE_MS)).toBe(false);
    expect(continuesVisit('reload', null, 2000)).toBe(false);
  });

  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  let sessionStorage: ReturnType<typeof store>;
  let localStorage: ReturnType<typeof store>;

  async function load(type: 'navigate' | 'reload') {
    vi.resetModules();
    vi.stubGlobal('window', {
      location: { search: '' }, sessionStorage, localStorage, addEventListener: () => undefined,
      performance: { getEntriesByType: () => [{ type }] },
    });
    const { keyStore } = await import('@/lib/keys');
    const { checkpointStore } = await import('@/lib/checkpoint');
    return { keyStore, checkpointStore };
  }

  beforeEach(() => {
    sessionStorage = store();
    localStorage = store();
  });
  afterEach(() => vi.unstubAllGlobals());

  test('keys and password survive a refresh but not a new visit', async () => {
    const first = await load('navigate');
    first.checkpointStore.open();
    KEY_IDS.forEach((id) => first.keyStore.collect(id));

    const refreshed = await load('reload');
    expect(refreshed.keyStore.get()).toEqual(KEY_IDS);
    expect(refreshed.checkpointStore.isOpen()).toBe(true);

    const revisited = await load('navigate');
    expect(revisited.keyStore.get()).toEqual([]);
    expect(revisited.checkpointStore.isOpen()).toBe(false);
  });

  test('forgets progress saved by the earlier version of the site', async () => {
    localStorage.setItem('priya-birthday:keys:v1', JSON.stringify(KEY_IDS));
    expect((await load('reload')).keyStore.get()).toEqual([]);
    expect(localStorage.getItem('priya-birthday:keys:v1')).toBeNull();
  });
});
