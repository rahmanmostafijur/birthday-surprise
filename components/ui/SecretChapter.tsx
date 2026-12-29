'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { silenceVoices } from '@/lib/audio';
import { experience, resetConstellation, resetSecret } from '@/lib/store';
import { HeartText } from './HeartText';
import { BackIcon } from './Icons';
import { useVoice, VoiceControls } from './Voice';
import ui from './ui.module.css';
import styles from './surprises.module.css';

/** Seconds of handwriting per character, clamped per line. */
const WRITE_SPEED = 0.034;

function writeDuration(text: string): number {
  return Math.min(3.4, Math.max(0.9, text.length * WRITE_SPEED));
}

interface SecretChapterProps {
  open: boolean;
  /** Called once the chapter has faded out and the journey can resume. */
  onClosed: () => void;
}

/**
 * The secret sixth chapter's director and DOM layer. One GSAP timeline darkens
 * the world, moves the camera to the heart-shaped door, plays the key and
 * door beats (read by the 3D scene from `experience.secret`), floods the
 * screen with light and reveals the room, its handwritten message and voice.
 */
export function SecretChapter({ open, onClosed }: SecretChapterProps) {
  if (!open) return null;
  return <SecretChapterLayer onClosed={onClosed} />;
}

function SecretChapterLayer({ onClosed }: { onClosed: () => void }) {
  const { secret } = birthdayConfig;
  const lines = useMemo(
    () => [secret.message.salutation, ...secret.message.paragraphs, secret.message.closing],
    [secret.message],
  );
  const voice = useVoice(secret.voice, lines);
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const unlock = useRef<HTMLParagraphElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const finale = useRef<HTMLParagraphElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const leaving = useRef(false);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    timeline.current?.kill();
    gsap.timeline()
      .to(veil.current, { autoAlpha: 1, duration: 0.9, ease: 'power2.in' })
      .call(() => {
        resetSecret();
        resetConstellation();
        // DimVeil fades the journey back in from darkness.
        experience.dim = 1;
        gsap.to(experience, { dim: 0, duration: 1.4, ease: 'power2.out' });
        onClosed();
      });
  }, [onClosed]);

  useEffect(() => {
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    // Move keyboard focus into the dialog now (the journey behind it turns inert),
    // and hand it back to whatever opened the chapter once it closes.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.current?.focus({ preventScroll: true });
    // The love letter's recording must not talk over the unlock.
    silenceVoices();
    resetSecret();
    const s = experience.secret;
    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline();
    tl.fromTo(veil.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.4, ease: 'power2.in' }, 0)
      .to(experience, { dim: 0.85, duration: 1.2 }, 0)
      .call(() => {
        resetSecret();
        s.active = true;
        // Coming from the constellation, its stars stay until the dark covers them.
        resetConstellation();
      }, [], 1.45)
      .to(veil.current, { autoAlpha: 0, duration: 1.3, ease: 'power2.out' }, 1.6)
      .to(s, { keys: 1, duration: 1.6, ease: 'power1.out' }, 1.7)
      .to(s, { merge: 1, duration: 1.9, ease: 'power1.inOut' }, 3.1)
      .to(s, { door: 1, duration: 2.2, ease: 'power2.out' }, 3.7)
      .fromTo(unlock.current, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 4.0)
      .to(s, { insert: 1, duration: 2.1, ease: 'none' }, 5.1)
      .to(s, { open: 1, duration: 2.3, ease: 'power1.inOut' }, 7.2)
      .to(experience, { dim: 0, duration: 2.6 }, 7.3)
      .to(s, { cam: 0.62, duration: 2.8, ease: 'power1.inOut' }, 7.4)
      .to(unlock.current, { autoAlpha: 0, duration: 0.9 }, 8.0)
      .to(s, { flood: 1, duration: 1.5, ease: 'power2.in' }, 8.0)
      .fromTo(flash.current, { autoAlpha: 0 }, { autoAlpha: 0.95, duration: 1.3, ease: 'power2.in' }, 8.3)
      .to(s, { flood: 0, duration: 1.2 }, 9.6)
      .to(flash.current, { autoAlpha: 0, duration: 1.8, ease: 'power2.out' }, 9.7)
      .to(s, { room: 1, duration: 3, ease: 'power1.inOut' }, 9.7)
      .to(s, { cam: 1, duration: 4.5, ease: 'power2.out' }, 10.2)
      .fromTo(back.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 10.5)
      .call(() => back.current?.focus({ preventScroll: true }), [], 10.6)
      .fromTo(heading.current, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 1.4 }, 10.6)
      .fromTo(card.current, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'power2.out' }, 11.6);

    let at = 12.4;
    q('[data-write]').forEach((el) => {
      const d = writeDuration(el.textContent ?? '');
      tl.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: d, ease: 'power1.inOut' }, at);
      at += d + 0.3;
    });
    tl.to(heading.current, { autoAlpha: 0, duration: 1 }, at + 0.3)
      .fromTo(finale.current, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 2, ease: 'power2.out' }, at + 1.1);
    if (experience.motion < 1) tl.timeScale(1.8);
    timeline.current = tl;

    // Escape leaves at any point, including during the unlock sequence.
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') leave();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      tl.kill();
      window.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
      if (experience.secret.active) resetSecret();
      resetConstellation();
      // After this render the journey is interactive again; restore focus there.
      requestAnimationFrame(() => {
        // Coming from the constellation there is no opener left; use the button that leads here.
        const target = opener?.isConnected && opener !== document.body
          ? opener
          : document.querySelector<HTMLElement>('[data-secret-return]');
        target?.focus({ preventScroll: true });
      });
    };
  }, [leave]);

  return (
    <div ref={root} className={styles.secretRoot} role="dialog" aria-modal="true" aria-label={secret.heading} tabIndex={-1}>
      <div ref={veil} className={styles.secretVeil} aria-hidden="true" />
      <div ref={flash} className={styles.secretFlash} aria-hidden="true" />

      <p ref={unlock} className={`${styles.secretUnlock} ${ui.goldText}`}>{secret.unlockLine}</p>

      <button ref={back} type="button" className={`${styles.ghostPill} ${styles.secretBack}`} onClick={leave}>
        <BackIcon /> {secret.backLabel}
      </button>

      <div ref={heading} className={styles.secretHeading}>
        <h2 className={ui.goldText}>{secret.heading}</h2>
        <p>{secret.subheading}</p>
      </div>

      <div ref={card} className={styles.secretCard}>
        {lines.map((line, i) => (
          <p
            key={i}
            data-write
            className={`${i === 0 ? styles.secretSalutation : ''} ${i === lines.length - 1 ? styles.secretClosing : ''} ${voice.active === i ? styles.reading : ''}`}
          >
            <HeartText>{line}</HeartText>
          </p>
        ))}
        <VoiceControls voice={voice} label={secret.voice.label} />
      </div>

      <p ref={finale} className={styles.secretFinal}>
        <span className={`${ui.goldText} ${styles.goldLines}`}><HeartText>{secret.finalMessage}</HeartText></span>
      </p>
    </div>
  );
}
