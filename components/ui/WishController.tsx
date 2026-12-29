'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { allOut, candleTarget, nearestLit, touchDirection } from '@/lib/candles';
import { canListen, listenForBreath } from '@/lib/microphone';
import { range, smoothstep } from '@/lib/timeline';
import { experience, isAway } from '@/lib/store';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import { HeartText } from './HeartText';
import { MicIcon } from './Icons';
import ui from './ui.module.css';
import styles from './surprises.module.css';

/** Scroll window (in the birthday chapter) during which the wish prompt is offered. */
const WINDOW = { fadeIn: [0.214, 0.226], fadeOut: [0.322, 0.334] } as const;
/** A touched flame bends, dies and starts to smoke in this time. */
const PUFF_SECONDS = 1;
/** After the last flame: only embers, smoke and the dark, before the celebration. */
const HUSH_SECONDS = 1.9;
/** Listening this long without a breath: suggest coming closer, or touching the candles. */
const HELP_AFTER_SECONDS = 7;
/** The microphone is let go after this long without her finishing. */
const LISTEN_LIMIT_SECONDS = 60;

/** `blowing`: the button is putting out every candle at once. */
type Phase = 'idle' | 'listening' | 'blowing' | 'done';

/** Darkens the world in step with `experience.dim`. */
export function DimVeil() {
  const ref = useRef<HTMLDivElement>(null);
  useProgressFrame(() => applyFade(ref.current, experience.dim * 0.7));
  return <div ref={ref} className={styles.dimVeil} aria-hidden="true" />;
}

/**
 * "Make a wish and blow out your candles", in two ways that never depend on
 * each other: blowing into the microphone (asked for only after a click), or
 * touching the candles, one by one or all at once with the button.
 */
export function WishController() {
  const { wish } = birthdayConfig;
  const panel = useRef<HTMLDivElement>(null);
  const success = useRef<HTMLParagraphElement>(null);
  /** The microphone in use or being asked for; aborting lets it go, however late it arrives. */
  const mic = useRef<AbortController | null>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const phaseRef = useRef<Phase>('idle');
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState<string | null>(null);

  const updatePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const releaseMic = useCallback(() => {
    mic.current?.abort();
    mic.current = null;
  }, []);

  /** Abandon an unfinished blow: release the mic and let the flames and light settle back. */
  const abandon = useCallback(() => {
    releaseMic();
    timeline.current?.kill();
    timeline.current = null;
    experience.wish.wind = 0;
    experience.wish.progress = 0;
    experience.dim = 0;
    updatePhase('idle');
  }, [releaseMic, updatePhase]);

  const celebrate = useCallback(() => {
    if (phaseRef.current === 'done') return;
    releaseMic();
    updatePhase('done');
    const reduced = experience.motion < 1;
    timeline.current?.kill();
    const tl = gsap.timeline();
    const joy = HUSH_SECONDS;
    tl.to(experience.wish, { wind: 0, progress: 1, duration: 0.6, ease: 'power2.out' }, 0)
      .to(experience, { dim: 0.45, duration: 0.9, ease: 'power2.out' }, 0)
      .to(experience.wish, { burst: 1, duration: reduced ? 2.6 : 5, ease: 'none' }, joy)
      .to(experience, { glow: 1, duration: 0.8, ease: 'power2.out' }, joy)
      .to(experience, { dim: 0, duration: 2.6, ease: 'power2.inOut' }, joy + 0.5)
      .to(experience, { glow: 0, duration: 2.4, ease: 'power2.in' }, joy + 1.7)
      .fromTo(success.current, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'power3.out' }, joy + 0.4)
      .to(success.current, { autoAlpha: 0, duration: 1.4 }, joy + (reduced ? 4.1 : 6.6));
    timeline.current = tl;
  }, [releaseMic, updatePhase]);

  useProgressFrame((p) => {
    const open = phaseRef.current !== 'done';
    const fade = smoothstep(Math.min(range(p, ...WINDOW.fadeIn), 1 - range(p, ...WINDOW.fadeOut)));
    applyFade(panel.current, open ? fade : 0, true);
    candleTarget.isOffered = (phaseRef.current === 'idle' || phaseRef.current === 'listening') && fade > 0.5 && !isAway();
    // Leaving the chapter (or the secret chapter opening) mid-wish.
    const busy = phaseRef.current === 'listening' || phaseRef.current === 'blowing' || mic.current !== null;
    if (busy && (fade === 0 || isAway())) abandon();
    // By breath, by touch or a bit of both: once the last one is out, and she is here to see it.
    const waiting = phaseRef.current === 'idle' || phaseRef.current === 'listening';
    if (waiting && fade > 0.5 && !isAway() && allOut(experience.wish)) celebrate();
    // The wish belongs to the cake: its last words do not follow her into the next chapter.
    if (phaseRef.current === 'done' && timeline.current && (fade === 0 || isAway())) {
      timeline.current.progress(1);
      timeline.current = null;
    }
  });

  const listen = useCallback(async () => {
    // One request at a time: a double tap must never open a second, orphaned stream.
    if (mic.current) return;
    setNote(null);
    if (!canListen()) {
      setNote(wish.micUnavailable);
      return;
    }
    const request = new AbortController();
    mic.current = request;
    const fail = (): void => {
      if (request.signal.aborted) return;
      abandon();
      setNote(wish.micUnavailable);
    };
    try {
      await listenForBreath({
        signal: request.signal,
        onBreath: (breath, seconds) => {
          if (request.signal.aborted) return;
          experience.wish.wind += (breath.strength - experience.wish.wind) * 0.35;
          experience.wish.progress = Math.max(experience.wish.progress, breath.progress);
          experience.dim = breath.progress * 0.35;
          if (breath.progress === 0 && seconds > HELP_AFTER_SECONDS) setNote(wish.blowCloser);
          if (seconds > LISTEN_LIMIT_SECONDS) abandon();
        },
        onLost: fail,
      });
      if (request.signal.aborted) return;
      if (document.hidden) abandon();
      else updatePhase('listening');
    } catch {
      // Refused, missing or broken microphone: the candles can still be touched.
      fail();
    }
  }, [wish.micUnavailable, wish.blowCloser, abandon, updatePhase]);

  /** The button: one soft breath over the whole cake, without a microphone. */
  const blowAll = useCallback(() => {
    releaseMic();
    timeline.current?.kill();
    const tl = gsap.timeline({ onComplete: celebrate });
    tl.to(experience.wish, { wind: 0.95, duration: 0.35, ease: 'power2.out' })
      .to(experience.wish, { progress: 1, duration: 2, ease: 'power1.in' }, 0.25)
      .to(experience, { dim: 0.35, duration: 2 }, 0.25);
    timeline.current = tl;
    updatePhase('blowing');
  }, [celebrate, releaseMic, updatePhase]);

  /** A touch on the cake puts out the burning candle closest to the finger. */
  const touchCandle = useCallback((e: PointerEvent<HTMLButtonElement>) => {
    const index = nearestLit(candleTarget.points, experience.wish, e.clientX, e.clientY);
    if (index === null) return;
    experience.wish.candles[index].direction = touchDirection(candleTarget.points[index].x, e.clientX);
    // Taken from this very moment, so a second finger in the same frame finds another candle.
    gsap.fromTo(experience.wish.candles[index], { out: 0.01 }, {
      out: 1,
      duration: PUFF_SECONDS,
      ease: 'none',
    });
  }, []);

  const registerTarget = useCallback((el: HTMLButtonElement | null) => {
    candleTarget.button = el;
  }, []);

  // Never listen behind her back: switching tab or app lets the microphone go.
  useEffect(() => {
    const onVisibility = (): void => {
      if (document.hidden && phaseRef.current === 'listening') abandon();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [abandon]);

  useEffect(() => () => {
    // Unmounting (even with a permission prompt still open): any late stream is discarded.
    releaseMic();
    timeline.current?.kill();
    gsap.killTweensOf(experience.wish.candles);
    candleTarget.isOffered = false;
  }, [releaseMic]);

  return (
    <>
      {/* The labelled button below does the same for keyboards and screen readers. */}
      <button ref={registerTarget} type="button" className={styles.candleTarget} tabIndex={-1} aria-hidden="true" onPointerUp={touchCandle} />
      <div ref={panel} className={styles.wishPanel} role="group" aria-label="Birthday wish">
        <p className={styles.wishPrompt}><HeartText>{wish.prompt}</HeartText></p>
        <div className={styles.wishButtons}>
          {phase === 'listening' ? (
            <span className={styles.wishListening} role="status">
              <span className={styles.wishMeter} aria-hidden="true" />
              {wish.listening}
            </span>
          ) : (
            <button type="button" className={styles.goldPill} onClick={listen} disabled={phase === 'blowing'}>
              {wish.micButton}
              <MicIcon />
            </button>
          )}
          <button type="button" className={styles.ghostPill} onClick={blowAll} disabled={phase === 'blowing'}>
            {wish.tapButton}
          </button>
        </div>
        <p className={styles.wishNote} role={note ? 'status' : undefined}>{note ?? wish.privacyNote}</p>
      </div>
      <p ref={success} className={styles.wishSuccess} role="status">
        <span className={ui.goldText}>{wish.success}</span>
      </p>
    </>
  );
}
