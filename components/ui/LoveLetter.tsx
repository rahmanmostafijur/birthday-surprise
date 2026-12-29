'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { HeartText } from './HeartText';
import { useVoice, VoiceControls } from './Voice';
import { WaxSeal } from './WaxSeal';
import styles from './letter.module.css';

type Stage = 'sealed' | 'opening' | 'open';

/** Seconds of handwriting per character, clamped per line. */
const WRITE_SPEED = 0.03;

/** When the letter takes over keyboard focus: it is visible, and the seal is still there. */
const FOCUS_AT = { full: 2.4, reduced: 0.35 } as const;

/** Less than this below the edge is only the paper's margin. */
const MORE_SLOP_PX = 12;

interface LetterParts {
  envelope: HTMLElement;
  sheet: HTMLElement;
  controls: HTMLElement | null;
}

/** Seal breaks, flap lifts, the letter slides out, comes closer and is written line by line. */
function buildOpening({ envelope, sheet, controls }: LetterParts, reduced: boolean, onComplete: () => void): gsap.core.Timeline {
  const part = gsap.utils.selector(envelope);
  const tl = gsap.timeline({ onComplete });
  if (reduced) {
    tl.to(envelope, { autoAlpha: 0, duration: 0.5 })
      .fromTo(sheet, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.3);
  } else {
    tl.to(part('[data-crack]'), { autoAlpha: 1, scale: 1.5, duration: 0.22, ease: 'power2.out' })
      .to(part('[data-crack]'), { autoAlpha: 0, scale: 2.2, duration: 0.5 }, 0.22)
      .to(part('[data-half="l"]'), { x: -30, y: 70, rotate: -44, autoAlpha: 0, duration: 0.95, ease: 'power2.in' }, 0.14)
      .to(part('[data-half="r"]'), { x: 34, y: 82, rotate: 52, autoAlpha: 0, duration: 0.95, ease: 'power2.in' }, 0.14)
      // Opacity only: hiding the button would drop keyboard focus.
      .to(part('button'), { opacity: 0, duration: 0.4 }, 0.75)
      .to(part('[data-fade]'), { autoAlpha: 0, duration: 0.4 }, 0.1)
      .to(part('[data-flap]'), { rotateX: 178, duration: 1.05, ease: 'power2.inOut' }, 0.6)
      // Past upright the flap is behind the letter, not in front of it.
      .set(part('[data-flap]'), { zIndex: 0 }, 1.15)
      .to(part('[data-sheet]'), { yPercent: -62, duration: 1.15, ease: 'power2.inOut' }, 1.45)
      .to(envelope, { y: 120, autoAlpha: 0, duration: 0.95, ease: 'power2.in' }, 2.35)
      .fromTo(sheet, { autoAlpha: 0, y: 46, scale: 0.7, rotateX: 26 }, { autoAlpha: 1, y: 0, scale: 1, rotateX: 0, duration: 1.25, ease: 'power3.out' }, 2.3);
  }
  let at = tl.duration() + (reduced ? 0.1 : -0.25);
  sheet.querySelectorAll<HTMLElement>('[data-write]').forEach((el) => {
    const seconds = reduced ? 0.3 : Math.min(2.6, Math.max(0.7, (el.textContent?.length ?? 20) * WRITE_SPEED));
    tl.fromTo(el, { clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0% -20% 0)', duration: seconds, ease: 'power1.inOut' }, at);
    at += seconds + (reduced ? 0.05 : 0.2);
  });
  if (controls) tl.fromTo(controls, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.8 }, at);
  return tl;
}

/** The closed envelope, drawn from behind: pocket, folded sides, flap and seal. */
function Envelope({ label, hint, onOpen }: { label: string; hint: string; onOpen: () => void }) {
  return (
    <>
      <span className={styles.inside} aria-hidden="true" />
      <span data-sheet className={styles.folded} aria-hidden="true" />
      <span className={styles.pocket} aria-hidden="true">
        <span className={`${styles.side} ${styles.sideL}`} />
        <span className={`${styles.side} ${styles.sideR}`} />
        <span className={styles.front} />
      </span>
      <span data-flap className={styles.flap} aria-hidden="true">
        <span className={styles.flapOuter} />
        <span className={styles.flapInner} />
      </span>
      <p data-fade className={styles.label}>{label}</p>
      <button type="button" className={styles.seal} onClick={onOpen} aria-label={`${hint}: break the wax seal and open the letter`}>
        <WaxSeal />
      </button>
      <p data-fade className={styles.hint}>{hint}</p>
    </>
  );
}

/**
 * The love letter, read entirely from the config. It arrives in an envelope
 * under a wax seal; breaking the seal slides the letter out, writes it by hand
 * and reveals a golden button that plays the recorded voice (if there is one).
 */
export function LoveLetter() {
  const { salutation, paragraphs, closing, signature, envelopeLabel, sealHint, voice: recording } = birthdayConfig.letter;
  const lines = useMemo(
    () => [salutation, ...paragraphs, signature ? `${closing} ${signature}` : closing],
    [salutation, paragraphs, closing, signature],
  );
  const voice = useVoice(recording, lines);
  const [stage, setStage] = useState<Stage>('sealed');
  const envelope = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  /** Part of the letter is still below the edge of the sheet. */
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => () => {
    timeline.current?.kill();
  }, []);

  const checkMore = useCallback(() => {
    const paper = sheet.current;
    if (paper) setHasMore(paper.scrollHeight - paper.clientHeight - paper.scrollTop > MORE_SLOP_PX);
  }, []);

  useEffect(() => {
    if (stage !== 'open') return undefined;
    checkMore();
    window.addEventListener('resize', checkMore);
    return () => window.removeEventListener('resize', checkMore);
  }, [stage, checkMore]);

  const breakSeal = useCallback(() => {
    const env = envelope.current;
    const paper = sheet.current;
    if (stage !== 'sealed' || !env || !paper) return;
    setStage('opening');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timeline.current = buildOpening({ envelope: env, sheet: paper, controls: controls.current }, reduced, () => {
      setStage('open');
    });
    // The seal is about to disappear: hand keyboard focus to the letter before it does.
    timeline.current.call(() => {
      if (env.contains(document.activeElement)) paper.focus({ preventScroll: true });
    }, [], reduced ? FOCUS_AT.reduced : FOCUS_AT.full);
  }, [stage]);

  return (
    <div className={styles.stage}>
      {stage !== 'open' && (
        <div ref={envelope} className={styles.envelope}>
          <Envelope label={envelopeLabel} hint={sealHint} onOpen={breakSeal} />
        </div>
      )}
      <div
        ref={sheet}
        className={`${styles.paper} ${stage === 'sealed' ? styles.paperHidden : ''}`}
        aria-hidden={stage === 'sealed'}
        // Reachable by keyboard once open, because a long letter scrolls.
        tabIndex={stage === 'open' ? 0 : -1}
        onScroll={checkMore}
      >
        {lines.map((text, i) => (
          <p
            key={i}
            data-write
            className={`${i === 0 ? styles.salutation : ''} ${i === lines.length - 1 ? styles.closing : ''} ${voice.active === i ? styles.reading : ''}`}
          >
            <HeartText>{text}</HeartText>
          </p>
        ))}
        <div ref={controls} className={styles.controls}>
          <VoiceControls voice={voice} label={recording.label} />
        </div>
        {hasMore && <div className={styles.more} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg></div>}
      </div>
    </div>
  );
}
