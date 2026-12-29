'use client';

import { useCallback, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { experience } from '@/lib/store';
import { BackIcon, HeartIcon } from './Icons';
import { useSparkles } from './useSparkles';
import styles from './ui.module.css';

interface GiftRevealProps {
  open: boolean;
  onClose: () => void;
  /** True while the reveal fully covers the page, so the 3D scene behind it can rest. */
  onCovered?: (covered: boolean) => void;
}

/** Full-screen birthday message revealed by the "Open your gift" button. */
export function GiftReveal({ open, onClose, onCovered }: GiftRevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const intro = useRef<gsap.core.Timeline | null>(null);
  const { gift, name } = birthdayConfig;

  useSparkles(canvas, open);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    // Or a quick close would still let the intro report the page as covered.
    intro.current?.kill();
    onCovered?.(false);
    gsap.to(root.current, { opacity: 0, duration: 0.45, ease: 'power2.in', onComplete: onClose });
  }, [onClose, onCovered]);

  useEffect(() => {
    if (!open || !root.current) return;
    closing.current = false;
    const el = root.current;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    back.current?.focus();

    const q = gsap.utils.selector(el);
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    intro.current = tl;
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.6, onComplete: () => onCovered?.(true) });
    if (experience.motion < 1) {
      tl.set(q('[data-burst]'), { opacity: 0 }, 0)
        .set(q('[data-photo]'), { rotate: -3 }, 0)
        .fromTo(q('[data-photo], [data-line]'), { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0.3);
    } else {
      tl.fromTo(q('[data-burst]'), { scale: 0.1, opacity: 1 }, { scale: 3, opacity: 0, duration: 1.8, ease: 'power2.out' }, 0)
        .fromTo(q('[data-photo]'), { y: 80, rotate: -14, scale: 0.75, opacity: 0 }, { y: 0, rotate: -3, scale: 1, opacity: 1, duration: 1.3 }, 0.35)
        .fromTo(q('[data-line]'), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.18 }, 0.8);
    }

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      tl.kill();
      onCovered?.(false);
      gsap.killTweensOf(el);
      window.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
      // The page behind stops being inert after this render; hand focus back then.
      requestAnimationFrame(() => {
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, [open, close, onCovered]);

  if (!open) return null;

  return (
    <div ref={root} className={styles.reveal} role="dialog" aria-modal="true" aria-labelledby="gift-title">
      <canvas ref={canvas} className={styles.revealCanvas} aria-hidden="true" />
      <div data-burst className={styles.revealBurst} aria-hidden="true" />
      <button ref={back} type="button" className={styles.revealClose} onClick={close}>
        <BackIcon /> Back
      </button>
      <div className={styles.revealContent}>
        <figure data-photo className={styles.revealPhoto}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gift.photo} alt={gift.photoAlt} />
          <figcaption>{name} <HeartIcon /></figcaption>
        </figure>
        <h2 id="gift-title" data-line className={`${styles.revealTitle} ${styles.goldText}`}>{gift.title}</h2>
        <p data-line className={styles.revealMessage}>{gift.message}</p>
        <p data-line className={styles.revealSignoff}>{gift.signoff}</p>
      </div>
    </div>
  );
}
