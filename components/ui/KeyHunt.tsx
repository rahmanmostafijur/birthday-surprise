'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { KEY_IDS, hasAllKeys, keyStore, type KeyId } from '@/lib/keys';
import { keyButtons } from '@/lib/keyRegistry';
import { experience } from '@/lib/store';
import { gateRefs, gateStore } from '@/lib/gate';
import styles from './surprises.module.css';

/** Pause after the last key so its sparkle and message can land before the unlock begins. */
const UNLOCK_DELAY_MS = 2200;
/** The key that opens the landing gate counts as the first key of the hunt. */
const GATE_KEY_ID: KeyId = 'intro';

function KeyIcon({ found }: { found: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`${styles.keyIcon} ${found ? styles.keyIconOn : ''}`} aria-hidden="true">
      <path d="M12 9.2c-1-1.6-3.6-1.3-3.6.8 0 1.6 2.2 2.9 3.6 4 1.4-1.1 3.6-2.4 3.6-4 0-2.1-2.6-2.4-3.6-.8z" />
      <path d="M12 14v8M12 19.2h2.6M12 21.4h1.8" />
    </svg>
  );
}

interface KeyHuntProps {
  /** Starts the secret-chapter sequence. */
  onUnlock: () => void;
}

/**
 * DOM side of the golden-key hunt: invisible hotspots pinned over each 3D
 * key (positioned by KeyProjector), the discreet collection indicator, and
 * the "secret discovered" message.
 */
export function KeyHunt({ onUnlock }: KeyHuntProps) {
  const { keys: copy } = birthdayConfig;
  const found = useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
  const toast = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLElement | null>(null);
  const unlockTimer = useRef<number | undefined>(undefined);
  const all = hasAllKeys(found);

  useEffect(() => {
    const toastEl = toast.current;
    return () => {
      window.clearTimeout(unlockTimer.current);
      if (toastEl) gsap.killTweensOf(toastEl);
    };
  }, []);

  const setIndicator = useCallback((el: HTMLElement | null) => {
    indicator.current = el;
  }, []);

  const collect = useCallback((id: KeyId) => {
    // A hotspot used from the keyboard unmounts once collected: move focus to the key row.
    const hadFocus = document.activeElement === keyButtons.get(id);
    if (!keyStore.collect(id)) return;
    experience.keyHover = null;
    if (hadFocus) requestAnimationFrame(() => indicator.current?.focus({ preventScroll: true }));
    if (toast.current) {
      gsap.killTweensOf(toast.current);
      gsap.timeline()
        .fromTo(toast.current, { autoAlpha: 0, y: -12, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' })
        .to(toast.current, { autoAlpha: 0, y: -8, duration: 0.8, ease: 'power2.in' }, '+=3');
    }
    if (hasAllKeys(keyStore.get())) {
      window.clearTimeout(unlockTimer.current);
      unlockTimer.current = window.setTimeout(onUnlock, UNLOCK_DELAY_MS);
    }
  }, [onUnlock]);

  // Key 1 is the landing key: it is collected by putting it into the heart lock.
  useEffect(() => gateStore.subscribe(() => {
    if (gateStore.get() !== 'open') return;
    // The gate's key button unmounts once used: keep keyboard focus on the page.
    const hadFocus = document.activeElement === gateRefs.button;
    collect(GATE_KEY_ID);
    if (hadFocus) requestAnimationFrame(() => indicator.current?.focus({ preventScroll: true }));
  }), [collect]);

  const hover = (id: KeyId | null) => () => {
    experience.keyHover = id;
  };

  return (
    <>
      {KEY_IDS.filter((id) => id !== GATE_KEY_ID && !found.includes(id)).map((id) => (
        <button
          key={id}
          type="button"
          ref={(el) => {
            if (el) keyButtons.set(id, el);
            else keyButtons.delete(id);
          }}
          className={styles.keyHotspot}
          aria-label="A tiny golden key is hidden here. Collect it."
          onClick={() => collect(id)}
          onPointerEnter={hover(id)}
          onPointerLeave={hover(null)}
          onFocus={hover(id)}
          onBlur={hover(null)}
        />
      ))}

      {found.length > 0 && (
        all ? (
          <button ref={setIndicator} type="button" className={`${styles.keyIndicator} ${styles.keyIndicatorAll}`} onClick={onUnlock}>
            <span className={styles.keyRow} aria-hidden="true">
              {KEY_IDS.map((id) => <KeyIcon key={id} found />)}
            </span>
            <span>{copy.enterSecretLabel}</span>
          </button>
        ) : (
          <div
            ref={setIndicator}
            className={styles.keyIndicator}
            role="img"
            tabIndex={-1}
            aria-label={`${found.length} of ${KEY_IDS.length} golden keys found`}
          >
            <span className={styles.keyRow}>
              {KEY_IDS.map((id) => <KeyIcon key={id} found={found.includes(id)} />)}
            </span>
          </div>
        )
      )}

      <div ref={toast} className={styles.keyToast} role="status" aria-live="polite">
        <span className={styles.keyToastSpark} aria-hidden="true">✦</span>
        <span>{copy.foundMessage}</span>
        <span className={styles.keyToastCount}>{`${found.length} / ${KEY_IDS.length}`}</span>
      </div>
    </>
  );
}
