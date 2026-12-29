import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { birthdayConfig } from '@/config/birthday';
import { isPassword } from '@/lib/checkpoint';
import { CHECKPOINT_STORAGE_KEY, STORAGE_KEY } from '@/lib/visit';

const { checkpoint } = birthdayConfig.keys;

describe('the secret password', () => {
  const accepts = (typed: string): boolean => isPassword(typed, checkpoint.password);

  test('opens with the right word', () => {
    expect(accepts('emonlovesyou')).toBe(true);
  });

  test('ignores capitals and spaces around it', () => {
    expect(accepts('EmonLovesYou')).toBe(true);
    expect(accepts('EMONLOVESYOU')).toBe(true);
    expect(accepts('  emonlovesyou \n')).toBe(true);
  });

  test('refuses anything else', () => {
    for (const typed of ['', '   ', 'emon', 'emon loves you', 'emonlovesyou!', 'ilovepriya']) {
      expect(accepts(typed)).toBe(false);
    }
  });

  test('is never shown in the dialog', () => {
    const { password, ...shown } = checkpoint;
    expect(JSON.stringify(shown).toLowerCase()).not.toContain(password);
  });
});

describe('remembering the checkpoint', () => {
  let saved: Map<string, string>;

  /** A refresh: modules start again, storage is kept. */
  async function visit(search = '?preview') {
    vi.resetModules();
    vi.stubGlobal('window', {
      location: { search },
      addEventListener: () => undefined,
      performance: { getEntriesByType: () => [{ type: 'reload' }] },
      localStorage: { removeItem: () => undefined },
      sessionStorage: {
        getItem: (k: string) => saved.get(k) ?? null,
        setItem: (k: string, v: string) => void saved.set(k, v),
        removeItem: (k: string) => void saved.delete(k),
      },
    });
    const { checkpointStore, isSecretEarned } = await import('@/lib/checkpoint');
    const { keyStore } = await import('@/lib/keys');
    return { checkpointStore, isSecretEarned, keyStore };
  }

  beforeEach(() => {
    saved = new Map([['priya-birthday:seen:v1', String(Date.now())]]);
  });
  afterEach(() => vi.unstubAllGlobals());

  test('is closed after the first key, which stays collected', async () => {
    const first = await visit();
    first.keyStore.collect('intro');
    expect(first.checkpointStore.isOpen()).toBe(false);

    const again = await visit();
    expect(again.keyStore.get()).toEqual(['intro']);
    expect(again.checkpointStore.isOpen()).toBe(false);
  });

  test('stays open after a refresh', async () => {
    const first = await visit();
    first.keyStore.collect('intro');
    first.checkpointStore.open();
    expect(first.checkpointStore.isOpen()).toBe(true);
    expect((await visit()).checkpointStore.isOpen()).toBe(true);
  });

  test('saved keys never replace the password', async () => {
    saved.set(STORAGE_KEY, '["intro","reveal"]');
    expect((await visit()).checkpointStore.isOpen()).toBe(false);
  });

  test('the secret chapter needs all five keys and the password', async () => {
    saved.set(STORAGE_KEY, '["intro","reveal","story","reasons"]');
    const { checkpointStore, keyStore, isSecretEarned } = await visit();
    checkpointStore.open();
    expect(isSecretEarned()).toBe(false);
    keyStore.collect('finale');
    expect(isSecretEarned()).toBe(true);

    saved.delete(CHECKPOINT_STORAGE_KEY);
    expect((await visit()).isSecretEarned()).toBe(false);
  });

  test('closes again with ?reset-surprises', async () => {
    saved.set(CHECKPOINT_STORAGE_KEY, 'open');
    saved.set(STORAGE_KEY, '["intro","reveal"]');
    const { checkpointStore } = await visit('?preview&reset-surprises');
    expect(checkpointStore.isOpen()).toBe(false);
    checkpointStore.open();
    expect(checkpointStore.isOpen()).toBe(true);
  });

  test('works for this visit when storage is unavailable', async () => {
    const { checkpointStore } = await visit();
    vi.stubGlobal('window', { location: { search: '' }, get sessionStorage(): never { throw new Error('blocked'); } });
    expect(checkpointStore.isOpen()).toBe(false);
    checkpointStore.open();
    expect(checkpointStore.isOpen()).toBe(true);
  });
});
