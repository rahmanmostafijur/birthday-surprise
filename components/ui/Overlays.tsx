'use client';

import { useRef, useSyncExternalStore } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { formatBirthdayDate, type Remaining } from '@/lib/countdown';
import { BEATS, beat, range, smoothstep } from '@/lib/timeline';
import { registerAnchor } from '@/lib/store';
import { KEY_IDS, hasAllKeys, keyStore } from '@/lib/keys';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import { Countdown } from './Countdown';
import { HeartText } from './HeartText';
import { GiftIcon, HeartIcon } from './Icons';
import { LoveLetter } from './LoveLetter';
import styles from './ui.module.css';

interface IntroOverlayProps {
  remaining: Remaining | null;
  isToday: boolean;
  /** Shows the "scroll" hint (hidden while the landing gate is still locked). */
  showScrollHint: boolean;
}

export function IntroOverlay({ remaining, isToday, showScrollHint }: IntroOverlayProps) {
  const headline = useRef<HTMLDivElement>(null);
  const countdown = useRef<HTMLDivElement>(null);
  const comeBack = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const hintAllowed = useRef(showScrollHint);
  hintAllowed.current = showScrollHint;
  const { intro, birthday } = birthdayConfig;
  const arrived = isToday || remaining?.isComplete;

  useProgressFrame((p) => {
    const [a, b] = BEATS.introUi;
    applyFade(headline.current, 1 - smoothstep(range(p, a + 0.01, b)));
    applyFade(countdown.current, 1 - smoothstep(range(p, a - 0.005, a + 0.03)));
    applyFade(comeBack.current, 1 - smoothstep(range(p, a, b - 0.01)));
    applyFade(hint.current, hintAllowed.current ? 1 - smoothstep(range(p, 0, 0.015)) : 0);
  });

  return (
    <>
      <div ref={(el) => { headline.current = el; registerAnchor('headline', el); }} className={styles.anchored}>
        <h1 className={`${styles.headline} ${styles.goldText}`}>{intro.headline}</h1>
      </div>
      <div ref={(el) => { countdown.current = el; registerAnchor('countdown', el); }} className={styles.anchored}>
        <Countdown remaining={remaining} arrivedLabel={formatBirthdayDate(birthday)} />
      </div>
      <div ref={(el) => { comeBack.current = el; registerAnchor('comeBack', el); }} className={styles.anchored}>
        <div className={styles.comeBack}>
          <div className={styles.divider} aria-hidden="true"><HeartIcon /></div>
          <p className={`${styles.script} ${styles.goldText}`} style={{ margin: 0 }}>
            {arrived ? intro.arrivedLine : `${intro.comeBackPrefix} ${formatBirthdayDate(birthday)}`}
          </p>
        </div>
      </div>
      <div ref={hint} className={styles.scrollHint} aria-hidden="true">
        {intro.scrollHint}
        <span />
      </div>
    </>
  );
}

interface FinaleOverlayProps {
  onOpenGift: () => void;
  /** Opens the secret chapter, or explains how to when keys are still missing. */
  onSecret: () => void;
}

export function FinaleOverlay({ onOpenGift, onSecret }: FinaleOverlayProps) {
  const letter = useRef<HTMLDivElement>(null);
  const letterCard = useRef<HTMLDivElement>(null);
  const actions = useRef<HTMLDivElement>(null);
  const found = useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
  const footer = useRef<HTMLParagraphElement>(null);
  const { gift, keys, footer: footerText } = birthdayConfig;

  useProgressFrame((p) => {
    const l = smoothstep(beat(p, BEATS.letter));
    // Paper is solid long before it has settled into place.
    applyFade(letter.current, Math.min(1, l * 3), true);
    if (letterCard.current) {
      letterCard.current.style.transform =
        `translateY(${((1 - l) * 70).toFixed(1)}px) rotateX(${((1 - l) * 28).toFixed(2)}deg) rotate(${(-1.2 + (1 - l) * 3).toFixed(2)}deg) scale(${(0.9 + l * 0.1).toFixed(3)})`;
    }
    const c = smoothstep(beat(p, BEATS.cta));
    applyFade(actions.current, c, true);
    applyFade(footer.current, c);
  });

  return (
    <>
      <div ref={letter} className={styles.letterWrap}>
        <div ref={letterCard} className={styles.letterCard} role="group" aria-label="Love letter">
          <LoveLetter />
        </div>
      </div>
      <div ref={actions} className={styles.endActions}>
        <button type="button" className={styles.giftButton} onClick={onOpenGift}>
          {gift.buttonLabel}
          <GiftIcon />
        </button>
        <button type="button" className={styles.secretButton} onClick={onSecret}>
          {keys.enterSecretLabel}
          {!hasAllKeys(found) && <span className={styles.secretCount}>{`${found.length} / ${KEY_IDS.length} ${keys.countLabel}`}</span>}
        </button>
      </div>
      <p ref={footer} className={styles.footer}><HeartText>{footerText}</HeartText></p>
    </>
  );
}
