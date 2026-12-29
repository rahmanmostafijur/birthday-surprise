'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { KEY_IDS, hasAllKeys, keyStore, type KeyId } from '@/lib/keys';
import { keyButtons } from '@/lib/keyRegistry';
import { experience } from '@/lib/store';
import { gateRefs, gateStore } from '@/lib/gate';
import { KeyGuide } from './KeyGuide';
import { KeyIcon } from './KeyIcon';
import styles from './surprises.module.css';

/** Pause after the last key so its sparkle and message can land before the unlock begins. */
const UNLOCK_DELAY_MS = 2200;
/** Lets the heart's lock finish opening before the hunt is explained. */
const GUIDE_DELAY_MS = 1400;
/** The key that opens the landing gate counts as the first key of the hunt. */
const GATE_KEY_ID: KeyId = 'intro';

interface KeyHuntProps {
  /** Starts the secret-chapter sequence. */
  onUnlock: () => void;
}

/**
 * DOM side of the golden-key hunt: invisible hotspots pinned over each 3D
 * key (positioned by KeyProjector), the discreet collection indicator, and
 * the message shown for each key, and the guide that explains the hunt.
 */
export function KeyHunt({ onUnlock }: KeyHuntProps) {
  const { keys: copy } = birthdayConfig;
  const found = useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
  const toast = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLElement | null>(null);
  const unlockTimer = useRef<number | undefined>(undefined);
  const guideTimer = useRef<number | undefined>(undefined);
  const [guideOpen, setGuideOpen] = useState(false);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const all = hasAllKeys(found);

  useEffect(() => {
    const toastEl = toast.current;
    return () => {
      window.clearTimeout(unlockTimer.current);
      window.clearTimeout(guideTimer.current);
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
    const all = hasAllKeys(keyStore.get());
    // The first key comes with the guide instead of a message.
    if (id === GATE_KEY_ID && !all) {
      guideTimer.current = window.setTimeout(() => setGuideOpen(true), GUIDE_DELAY_MS);
      return;
    }
    if (toast.current) {
      gsap.killTweensOf(toast.current);
      gsap.timeline()
        .fromTo(toast.current, { autoAlpha: 0, y: -12, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' })
        .to(toast.current, { autoAlpha: 0, y: -8, duration: 0.8, ease: 'power2.in' }, '+=3');
    }
    if (all) {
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
          <button
            ref={setIndicator}
            type="button"
            className={`${styles.keyIndicator} ${styles.keyIndicatorHelp}`}
            aria-haspopup="dialog"
            aria-label={`${found.length} of ${KEY_IDS.length} golden keys found. ${copy.guide.openLabel}`}
            onClick={() => setGuideOpen(true)}
          >
            <span className={styles.keyRow}>
              {KEY_IDS.map((id) => <KeyIcon key={id} found={found.includes(id)} />)}
            </span>
            <span className={styles.keyHelp} aria-hidden="true">?</span>
          </button>
        )
      )}

      <KeyGuide open={guideOpen} found={found} onClose={closeGuide} />

      <div ref={toast} className={styles.keyToast} role="status" aria-live="polite">
        <span className={styles.keyToastSpark} aria-hidden="true">✦</span>
        <span>{all ? copy.allFoundMessage : copy.foundMessage}</span>
        <span className={styles.keyToastCount}>{`${found.length} / ${KEY_IDS.length}`}</span>
      </div>
    </>
  );
}
