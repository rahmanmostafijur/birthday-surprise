'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import type { Memory } from '@/config/types';
import { silenceVoices } from '@/lib/audio';
import { constellationButtons } from '@/lib/constellation';
import { experience, resetConstellation } from '@/lib/store';
import { BackIcon, CloseIcon, HeartIcon } from './Icons';
import ui from './ui.module.css';
import surprises from './surprises.module.css';
import styles from './constellation.module.css';

/** What is open under the stars: nothing, one chapter's memory, or the heart's message. */
type View = number | 'heart' | null;

/** Which side of its star each chapter's name stands on (lobes, sides and tip of the heart). */
const NAME_SIDES = ['above', 'above', 'right', 'below', 'left'] as const;

interface ConstellationChapterProps {
  /** Back to the journey. */
  onClosed: () => void;
  /** On to the secret chapter. */
  onContinue: () => void;
}

interface Layers {
  veil: HTMLElement | null;
  heading: HTMLElement | null;
  controls: HTMLElement[];
}

/** Dark falls, five stars rise, find their places, and are joined into a heart. */
function buildSequence({ veil, heading, controls }: Layers, onReady: () => void): gsap.core.Timeline {
  const c = experience.constellation;
  const tl = gsap.timeline();
  tl.fromTo(veil, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.3, ease: 'power2.in' }, 0)
    .call(() => {
      resetConstellation();
      c.active = true;
    }, [], 1.35)
    .to(veil, { autoAlpha: 0, duration: 1.8, ease: 'power2.out' }, 1.5)
    .to(c, { rise: 1, duration: 2.4, ease: 'none' }, 2.2)
    .to(c, { gather: 1, duration: 3, ease: 'none' }, 4.7)
    .to(c, { link: 1, duration: 3.4, ease: 'power1.inOut' }, 7.3)
    .to(c, { heart: 1, duration: 2, ease: 'power2.out' }, 10.3)
    .fromTo(heading, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 1.4, ease: 'power2.out' }, 10.4)
    .fromTo(controls, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9 }, 10.9)
    .call(onReady, [], 11);
  if (experience.motion < 1) tl.timeScale(2.4);
  return tl;
}

function MemoryCard({ memory, onClose, closeLabel }: { memory: Memory; onClose: () => void; closeLabel: string }) {
  return (
    <figure className={styles.card} aria-live="polite">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={memory.image} alt={memory.alt} />
      <figcaption>
        <span className={styles.chapter}>{memory.date}</span>
        <strong>{memory.title}</strong>
        <span className={styles.caption}>{memory.caption}</span>
      </figcaption>
      <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}><CloseIcon /></button>
    </figure>
  );
}

/**
 * The memory constellation: director and DOM layer. The 3D stars read their
 * beats from `experience.constellation` and pin the buttons below over
 * themselves; each star opens its chapter, the centre holds the last words.
 */
export function ConstellationChapter({ onClosed, onContinue }: ConstellationChapterProps) {
  const { constellation: copy, story, secret, keys } = birthdayConfig;
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const continuing = useRef(false);
  const lastStar = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>(null);
  const viewRef = useRef<View>(null);
  viewRef.current = view;

  const show = useCallback((next: View) => {
    if (typeof next === 'number') lastStar.current = next;
    setView(next);
    experience.constellation.focus = typeof next === 'number' ? next : null;
    gsap.to(experience.constellation, {
      aside: typeof next === 'number' ? 1 : 0, duration: experience.motion < 1 ? 0.01 : 1.1, ease: 'none', overwrite: 'auto',
    });
  }, []);

  /** Closing with the button or Escape hands keyboard focus back to the star. */
  const closeView = useCallback(() => {
    const star = viewRef.current === 'heart' ? null : lastStar.current;
    show(null);
    requestAnimationFrame(() => {
      const target = star === null ? constellationButtons.centre : constellationButtons.stars.get(star);
      target?.focus({ preventScroll: true });
    });
  }, [show]);

  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    gsap.to(veil.current, { autoAlpha: 1, duration: 0.8, ease: 'power2.in', overwrite: true, onComplete: () => {
      resetConstellation();
      experience.dim = 1;
      gsap.to(experience, { dim: 0, duration: 1.4, ease: 'power2.out' });
      onClosed();
    } });
  }, [onClosed]);

  const goOn = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    // The secret chapter darkens the stars itself, so they must outlive this layer.
    continuing.current = true;
    onContinue();
  }, [onContinue]);

  useEffect(() => {
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.current?.focus({ preventScroll: true });
    silenceVoices();
    const controls = [...(root.current?.querySelectorAll<HTMLElement>('[data-control]') ?? [])];
    const tl = buildSequence({ veil: veil.current, heading: heading.current, controls }, () => setReady(true));
    return () => {
      tl.kill();
      gsap.killTweensOf(experience.constellation);
      html.style.overflow = overflow;
      if (continuing.current) return;
      resetConstellation();
      requestAnimationFrame(() => {
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (viewRef.current !== null) closeView();
      else leave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeView, leave]);

  const hover = (index: number | null) => (): void => {
    experience.constellation.focus = index ?? (typeof viewRef.current === 'number' ? viewRef.current : null);
  };
  const memory = typeof view === 'number' ? story.memories[view] : null;

  return (
    <div ref={root} className={styles.root} role="dialog" aria-modal="true" aria-label={copy.heading} tabIndex={-1} data-ready={ready} data-view={view === 'heart' ? 'heart' : memory ? 'memory' : 'sky'}>
      <div ref={heading} className={styles.heading}>
        <h2 className={ui.goldText}>{copy.heading}</h2>
        <p>{copy.hint}</p>
      </div>

      {story.memories.map((m, i) => (
        <button
          key={m.id}
          type="button"
          ref={(el) => {
            if (el) constellationButtons.stars.set(i, el);
            else constellationButtons.stars.delete(i);
          }}
          className={styles.star}
          data-name={NAME_SIDES[i]}
          disabled={!ready}
          aria-label={`${m.date}: ${m.title}`}
          aria-pressed={view === i}
          onClick={() => show(view === i ? null : i)}
          onPointerEnter={hover(i)}
          onPointerLeave={hover(null)}
          onFocus={hover(i)}
          onBlur={hover(null)}
        >
          <span aria-hidden="true">{m.title}</span>
        </button>
      ))}

      <button
        ref={(el) => { constellationButtons.centre = el; }}
        type="button"
        className={styles.centre}
        disabled={!ready}
        aria-pressed={view === 'heart'}
        aria-label={copy.centreLabel}
        onClick={() => show(view === 'heart' ? null : 'heart')}
      >
        <HeartIcon />
      </button>

      {memory && <MemoryCard key={memory.id} memory={memory} onClose={closeView} closeLabel={copy.closeMemoryLabel} />}

      <div className={styles.message} aria-live="polite">
        {view === 'heart' && (
          <>
            <p className={styles.words}><span className={`${ui.goldText} ${surprises.goldLines}`}>{copy.message}</span></p>
            <p className={styles.signoff}>{copy.signoff}</p>
          </>
        )}
      </div>

      <button type="button" data-control className={`${surprises.ghostPill} ${styles.back}`} onClick={leave}>
        <BackIcon /> {secret.backLabel}
      </button>
      <button type="button" data-control className={`${surprises.goldPill} ${styles.next}`} onClick={goOn} disabled={!ready}>
        {keys.enterSecretLabel}
      </button>

      <div ref={veil} className={styles.veil} aria-hidden="true" />
    </div>
  );
}
