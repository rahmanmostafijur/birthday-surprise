'use client';

import { useRef, useSyncExternalStore } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { chapterEnd, keyStore, nextKey } from '@/lib/keys';
import { range, smoothstep } from '@/lib/timeline';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import { KeyIcon } from './KeyIcon';
import styles from './keyHunt.module.css';

/** The message appears over this last stretch before the page stops. */
const APPROACH = 0.004;

/** At the end of a chapter whose key is still hidden: why the page stops, and where to look. */
export function ChapterGate({ onHelp }: { onHelp: () => void }) {
  const { guide } = birthdayConfig.keys;
  const found = useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
  const root = useRef<HTMLButtonElement>(null);
  const missing = nextKey(found);
  const isWaiting = missing !== null && missing !== 'intro';
  const end = chapterEnd(found);

  useProgressFrame((p) => {
    applyFade(root.current, isWaiting ? smoothstep(range(p, end - APPROACH, end - APPROACH / 2)) : 0, true);
  });

  return (
    <button ref={root} type="button" className={styles.gate} data-chapter={missing ?? undefined} aria-haspopup="dialog" onClick={onHelp}>
      <KeyIcon found />
      <span className={styles.gateText}>
        <strong>{guide.gateMessage}</strong>
        {isWaiting && <span>{guide.places[missing].hint}</span>}
      </span>
    </button>
  );
}
