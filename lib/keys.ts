import { STORAGE_KEY, visit } from './visit';

/**
 * The five hidden golden keys: which exist, which have been found, and how
 * progress is persisted. Pure helpers are separated from the browser store so
 * they can be unit tested.
 */

export const KEY_IDS = ['intro', 'reveal', 'story', 'reasons', 'finale'] as const;

export type KeyId = (typeof KEY_IDS)[number];

/** How far along the journey (0..1) each key can best be seen. */
export const KEY_VIEWPOINTS: Readonly<Record<KeyId, number>> = {
  intro: 0,
  reveal: 0.27,
  story: 0.495,
  reasons: 0.68,
  finale: 0.86,
};

/**
 * Where each chapter ends (0..1). The page stops there until the chapter's key
 * is found: after everything in it has been seen, before the next one begins.
 */
const CHAPTER_ENDS: Readonly<Record<KeyId, number>> = {
  intro: 0,
  reveal: 0.338,
  story: 0.587,
  reasons: 0.77,
  finale: 0.935,
};

const isKeyId = (v: unknown): v is KeyId => typeof v === 'string' && (KEY_IDS as readonly string[]).includes(v);

/** Parses stored progress, ignoring anything malformed or unknown. */
export function parseKeys(raw: string | null): readonly KeyId[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return KEY_IDS.filter((id) => data.some((v) => v === id && isKeyId(v)));
  } catch {
    return [];
  }
}

export function serializeKeys(keys: readonly KeyId[]): string {
  return JSON.stringify(KEY_IDS.filter((id) => keys.includes(id)));
}

/** Returns a new list including `id` (in canonical order), or the same list if already present. */
export function collectKey(keys: readonly KeyId[], id: KeyId): readonly KeyId[] {
  if (keys.includes(id)) return keys;
  return KEY_IDS.filter((k) => k === id || keys.includes(k));
}

/** The key to find now, or null when the hunt is over. */
export const nextKey = (keys: readonly KeyId[]): KeyId | null => KEY_IDS.find((id) => !keys.includes(id)) ?? null;

/** How far the journey can be scrolled with these keys, 0..1. */
export function chapterEnd(keys: readonly KeyId[]): number {
  const missing = nextKey(keys);
  return missing ? CHAPTER_ENDS[missing] : 1;
}

export const hasAllKeys = (keys: readonly KeyId[]): boolean => KEY_IDS.every((id) => keys.includes(id));

/* ───────────── Browser store ───────────── */

type Listener = () => void;

const EMPTY: readonly KeyId[] = [];
let current: readonly KeyId[] = EMPTY;
let loaded = false;
const listeners = new Set<Listener>();

function load(): void {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  current = parseKeys(visit.read(STORAGE_KEY));
}

function emit(): void {
  listeners.forEach((l) => l());
}

export const keyStore = {
  get(): readonly KeyId[] {
    load();
    return current;
  },
  getServer(): readonly KeyId[] {
    return EMPTY;
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** Marks a key as found. Returns true if it was newly collected. */
  collect(id: KeyId): boolean {
    load();
    const next = collectKey(current, id);
    if (next === current) return false;
    current = next;
    visit.save(STORAGE_KEY, serializeKeys(next));
    emit();
    return true;
  },
};
