'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { HeartText } from './HeartText';
import { useVoice, VoiceControls } from './Voice';
import ui from './ui.module.css';
import styles from './surprises.module.css';

type Stage = 'sealed' | 'opening' | 'open';

const WRITE_SPEED = 0.03;

/**
 * The love letter, read entirely from the config. It arrives folded under a
 * wax seal that glows when approached; breaking the seal unfolds the letter,
 * writes it out by hand and reveals a golden button that plays the recorded
 * voice reading it (if the recording exists).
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
  const body = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => () => {
    timeline.current?.kill();
  }, []);

  const breakSeal = useCallback(() => {
    if (stage !== 'sealed' || !envelope.current || !body.current) return;
    setStage('opening');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const env = gsap.utils.selector(envelope.current);
    const bodyEl = body.current;
    const tl = gsap.timeline({
      onComplete: () => {
        bodyEl.style.height = 'auto';
        // The seal button is about to disappear: keep keyboard focus on the letter.
        const sealFocused = envelope.current?.contains(document.activeElement) ?? false;
        if (sealFocused) bodyEl.focus({ preventScroll: true });
        setStage('open');
      },
    });
    tl.to(env('[data-crack]'), { autoAlpha: 1, scale: 1.6, duration: 0.25, ease: 'power2.out' })
      .to(env('[data-crack]'), { autoAlpha: 0, scale: 2.4, duration: 0.5 }, 0.25)
      .to(env('[data-half="l"]'), { x: -34, y: 46, rotate: -38, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, 0.15)
      .to(env('[data-half="r"]'), { x: 34, y: 52, rotate: 42, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, 0.15)
      .to(env('[data-fade]'), { autoAlpha: 0, duration: 0.5 }, 0.2)
      .to(envelope.current, { height: 0, paddingTop: 0, paddingBottom: 0, duration: 0.6, ease: 'power2.inOut' }, 0.7)
      .fromTo(bodyEl, { height: 0, rotateX: 75, autoAlpha: 0.3 }, {
        height: bodyEl.scrollHeight, rotateX: 0, autoAlpha: 1, duration: reduced ? 0.5 : 1.4, ease: 'power3.inOut',
      }, 0.9);
    let at = reduced ? 1.4 : 2.1;
    gsap.utils.toArray<HTMLElement>(bodyEl.querySelectorAll('[data-write]')).forEach((el) => {
      const d = reduced ? 0.3 : Math.min(2.6, Math.max(0.7, (el.textContent?.length ?? 20) * WRITE_SPEED));
      tl.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: d, ease: 'power1.inOut' }, at);
      at += d + (reduced ? 0.05 : 0.2);
    });
    if (controls.current) tl.fromTo(controls.current, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.8 }, at);
    timeline.current = tl;
  }, [stage]);

  return (
    <>
      {stage !== 'open' && (
        <div ref={envelope} className={styles.envelope}>
          <p data-fade className={styles.envelopeLabel}>{envelopeLabel}</p>
          <span data-fade className={styles.crease} aria-hidden="true" />
          <button type="button" className={styles.waxSeal} onClick={breakSeal} aria-label={`${sealHint}: break the wax seal and open the letter`}>
            <span data-half="l" className={`${styles.sealHalf} ${styles.sealHalfL}`} aria-hidden="true" />
            <span data-half="r" className={`${styles.sealHalf} ${styles.sealHalfR}`} aria-hidden="true" />
            <span data-crack className={styles.sealCrack} aria-hidden="true" />
          </button>
          <p data-fade className={styles.sealHint}>{sealHint}</p>
        </div>
      )}
      <div
        ref={body}
        className={styles.letterBody}
        style={stage === 'open' ? undefined : { height: 0 }}
        aria-hidden={stage === 'sealed'}
        tabIndex={-1}
      >
        {lines.map((text, i) => (
          <p
            key={i}
            data-write
            className={`${styles.letterLine} ${i === 0 ? ui.letterSalutation : ''} ${i === lines.length - 1 ? ui.letterClosing : ''} ${voice.active === i ? styles.reading : ''}`}
          >
            <HeartText>{text}</HeartText>
          </p>
        ))}
        <div ref={controls} className={styles.letterControls}>
          <VoiceControls voice={voice} label={recording.label} />
        </div>
      </div>
    </>
  );
}
