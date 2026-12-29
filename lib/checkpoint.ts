import { hasAllKeys, keyStore } from './keys';
import { CHECKPOINT_STORAGE_KEY, visit } from './visit';

/**
 * The secret password between the first golden key and the other four. This is
 * a game, not security: the password travels with the page like all its text.
 */

const OPEN = 'open';

const normalise = (text: string): string => text.trim().toLowerCase();

/** Capitals and spaces around the password do not matter. */
export const isPassword = (typed: string, password: string): boolean => normalise(typed) === normalise(password);

let open = false;
let loaded = false;

function load(): void {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  open = visit.read(CHECKPOINT_STORAGE_KEY) === OPEN;
}

export const checkpointStore = {
  isOpen(): boolean {
    load();
    return open;
  },
  open(): void {
    load();
    open = true;
    visit.save(CHECKPOINT_STORAGE_KEY, OPEN);
  },
};

/** The only way into the constellation and the secret chapter: all five keys and the password. */
export const isSecretEarned = (): boolean => hasAllKeys(keyStore.get()) && checkpointStore.isOpen();
