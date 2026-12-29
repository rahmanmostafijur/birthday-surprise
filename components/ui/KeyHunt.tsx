'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { KEY_IDS, hasAllKeys, keyStore, nextKey, type KeyId } from '@/lib/keys';
import { checkpointStore } from '@/lib/checkpoint';
import { keyButtons } from '@/lib/keyRegistry';
import { experience } from '@/lib/store';
import { gateRefs, gateStore } from '@/lib/gate';
import { KeyIcon } from './KeyIcon';
import { StarIcon } from './Icons';
import styles from './surprises.module.css';
import hunt from './keyHunt.module.css';

/** Pause after the last key so its sparkle and message can land before the sky opens. */
const UNLOCK_DELAY_MS = 2200;
/** Lets the heart's lock finish opening before the hunt is explained. */
const GUIDE_DELAY_MS = 1400;
/** The key that opens the landing gate counts as the first key of the hunt. */
const GATE_KEY_ID: KeyId = 'intro';

/** A found key flies up from where it was hidden and lands in its place in the row. */
function flyToRow(flyer: HTMLElement | null, from: DOMRect, row: HTMLElement | null, index: number): void {
  const place = row?.querySelectorAll('svg')[index];
  if (!flyer || !place || experience.motion < 1) return;
  const to = place.getBoundingClientRect();
  const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
  const end = { x: to.left + to.width / 2, y: to.top + to.height / 2 };
  gsap.killTweensOf([flyer, place]);
  gsap.timeline()
    .set(flyer, { ...start, xPercent: -50, yPercent: -50, autoAlpha: 1, scale: 2.4, rotate: 0 })
    .to(flyer, { y: start.y - 46, scale: 3.4, duration: 0.45, ease: 'power2.out' })
    .to(flyer, { x: end.x, duration: 0.85, ease: 'power1.in' }, 0.45)
    .to(flyer, { y: end.y, scale: 1, rotate: 360, duration: 0.85, ease: 'power2.inOut' }, 0.45)
    .set(flyer, { autoAlpha: 0 })
    .fromTo(place, { scale: 1.9 }, { scale: 1, duration: 0.7, ease: 'power3.out', transformOrigin: '50% 50%' });
}

interface KeyHuntProps {
  /** The fifth key has just been found. */
  onComplete: () => void;
  onOpenSecret: () => void;
  /** Explains what comes next: the secret password first, then where the keys are. */
  onOpenGuide: () => void;
}

/**
 * DOM side of the golden-key hunt: invisible hotspots pinned over each 3D
 * key (positioned by KeyProjector), the discreet collection indicator, and
 * the message shown for each key is found.
 */
export function KeyHunt({ onComplete, onOpenSecret, onOpenGuide }: KeyHuntProps) {
  const { keys: copy, constellation } = birthdayConfig;
  const flyer = useRef<HTMLSpanElement>(null);
  const found = useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
  const toast = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLElement | null>(null);
  const unlockTimer = useRef<number | undefined>(undefined);
  const guideTimer = useRef<number | undefined>(undefined);
  // The timer below must always call the newest version, which knows what is open by then.
  const complete = useRef(onComplete);
  complete.current = onComplete;
  const all = hasAllKeys(found);

  useEffect(() => {
    const toastEl = toast.current;
    const flyerEl = flyer.current;
    return () => {
      window.clearTimeout(unlockTimer.current);
      window.clearTimeout(guideTimer.current);
      if (toastEl) gsap.killTweensOf(toastEl);
      if (flyerEl) gsap.killTweensOf(flyerEl);
    };
  }, []);

  const setIndicator = useCallback((el: HTMLElement | null) => {
    indicator.current = el;
  }, []);

  const collect = useCallback((id: KeyId) => {
    if (id !== nextKey(keyStore.get())) return;
    // The other four keys wait for the secret password.
    if (id !== GATE_KEY_ID && !checkpointStore.isOpen()) {
      onOpenGuide();
      return;
    }
    // A hotspot used from the keyboard unmounts once collected: move focus to the key row.
    const hotspot = keyButtons.get(id);
    const hadFocus = document.activeElement === hotspot;
    const from = hotspot?.getBoundingClientRect();
    if (!keyStore.collect(id)) return;
    if (from) flyToRow(flyer.current, from, indicator.current, KEY_IDS.indexOf(id));
    experience.keyHover = null;
    if (hadFocus) requestAnimationFrame(() => indicator.current?.focus({ preventScroll: true }));
    const all = hasAllKeys(keyStore.get());
    // The first key leads to the password and the guide instead of a message (see below).
    if (id === GATE_KEY_ID && !all) return;
    if (toast.current) {
      // The reasons' heading stays on screen: there the message goes below it (see .keyToast).
      toast.current.dataset.chapter = id;
      gsap.killTweensOf(toast.current);
      gsap.timeline()
        .fromTo(toast.current, { autoAlpha: 0, y: -12, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.7, ease: 'power3.out' })
        .to(toast.current, { autoAlpha: 0, y: -8, duration: 0.8, ease: 'power2.in' }, '+=3');
    }
    if (all) {
      window.clearTimeout(unlockTimer.current);
      unlockTimer.current = window.setTimeout(() => complete.current(), UNLOCK_DELAY_MS);
    }
  }, [onOpenGuide]);

  // Key 1 is the landing key: it is collected by putting it into the heart lock.
  useEffect(() => gateStore.subscribe(() => {
    if (gateStore.get() !== 'open') return;
    // The gate's key button unmounts once used: keep keyboard focus on the page.
    const hadFocus = document.activeElement === gateRefs.button;
    const isFirstTime = !keyStore.get().includes(GATE_KEY_ID);
    collect(GATE_KEY_ID);
    // After a refresh the key is already hers, but the password may still be waiting.
    if ((isFirstTime && !hasAllKeys(keyStore.get())) || !checkpointStore.isOpen()) {
      guideTimer.current = window.setTimeout(onOpenGuide, GUIDE_DELAY_MS);
    }
    if (hadFocus) requestAnimationFrame(() => indicator.current?.focus({ preventScroll: true }));
  }), [collect, onOpenGuide]);

  /** Choosing where to go cancels the automatic opening that may still be on its way. */
  const choose = (open: () => void) => (): void => {
    window.clearTimeout(unlockTimer.current);
    open();
  };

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
          <div className={hunt.found}>
            <button ref={setIndicator} type="button" className={`${styles.keyIndicator} ${styles.keyIndicatorAll} ${hunt.secret}`} data-secret-return onClick={choose(onOpenSecret)}>
              <span className={`${styles.keyRow} ${hunt.row}`} aria-hidden="true">
                {KEY_IDS.map((id) => <KeyIcon key={id} found />)}
              </span>
              <span>{copy.enterSecretLabel}</span>
            </button>
            <button type="button" className={hunt.stars} onClick={choose(onComplete)} aria-label={constellation.openLabel}>
              <StarIcon />
              <span aria-hidden="true">{constellation.openLabel}</span>
            </button>
          </div>
        ) : (
          <button
            ref={setIndicator}
            type="button"
            className={`${styles.keyIndicator} ${styles.keyIndicatorHelp}`}
            aria-haspopup="dialog"
            aria-label={`${found.length} of ${KEY_IDS.length} golden keys found. ${copy.guide.openLabel}`}
            onClick={onOpenGuide}
          >
            <span className={styles.keyRow}>
              {KEY_IDS.map((id) => <KeyIcon key={id} found={found.includes(id)} />)}
            </span>
            <span className={styles.keyHelp} aria-hidden="true">?</span>
          </button>
        )
      )}

      <span ref={flyer} className={hunt.flyer} aria-hidden="true"><KeyIcon found /></span>

      <div ref={toast} className={styles.keyToast} role="status" aria-live="polite">
        <span className={styles.keyToastSpark} aria-hidden="true">✦</span>
        <span>{all ? copy.allFoundMessage : copy.foundMessage}</span>
        <span className={styles.keyToastCount}>{`${found.length} / ${KEY_IDS.length}`}</span>
      </div>
    </>
  );
}
