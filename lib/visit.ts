/**
 * Progress lasts for one visit: whoever opens the site again starts from the
 * beginning. A quick refresh continues, because a phone may reload the page by
 * itself after switching to another app.
 */

const PREFIX = 'priya-birthday:';
export const STORAGE_KEY = `${PREFIX}keys:v1`;
export const CHECKPOINT_STORAGE_KEY = `${PREFIX}checkpoint:v1`;
const SEEN_KEY = `${PREFIX}seen:v1`;
/** Away for longer than this, and a refresh counts as a new visit. */
export const PAUSE_MS = 30 * 60_000;

/** `type` is how the browser came to the page: "navigate", "reload"... */
export function continuesVisit(type: string | undefined, lastSeen: number | null, now: number): boolean {
  return type !== 'navigate' && lastSeen !== null && now - lastSeen < PAUSE_MS;
}

function navigationType(): string | undefined {
  const [entry] = window.performance.getEntriesByType('navigation');
  return (entry as PerformanceNavigationTiming | undefined)?.type;
}

function markSeen(): void {
  try {
    window.sessionStorage.setItem(SEEN_KEY, String(Date.now()));
  } catch {
    // Without storage every load is a new visit.
  }
}

let begun = false;

/** Once per page load: forgets the previous visit, unless this one continues it. */
function begin(): void {
  if (begun) return;
  begun = true;
  // Earlier versions remembered progress for good.
  [STORAGE_KEY, CHECKPOINT_STORAGE_KEY].forEach((key) => window.localStorage.removeItem(key));
  const seen = window.sessionStorage.getItem(SEEN_KEY);
  const isReset = new URLSearchParams(window.location.search).has('reset-surprises');
  if (isReset || !continuesVisit(navigationType(), seen === null ? null : Number(seen), Date.now())) {
    [STORAGE_KEY, CHECKPOINT_STORAGE_KEY].forEach((key) => window.sessionStorage.removeItem(key));
  }
  markSeen();
  window.addEventListener('pagehide', markSeen);
}

export const visit = {
  read(key: string): string | null {
    try {
      begin();
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  save(key: string, value: string): void {
    try {
      begin();
      window.sessionStorage.setItem(key, value);
      markSeen();
    } catch {
      // Private mode or full storage: progress still works until the page is closed.
    }
  },
};
