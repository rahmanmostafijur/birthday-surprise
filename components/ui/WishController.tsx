'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { BreathDetector } from '@/lib/breath';
import { range, smoothstep } from '@/lib/timeline';
import { experience, isAway } from '@/lib/store';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import { HeartText } from './HeartText';
import { CandleIcon } from './Icons';
import ui from './ui.module.css';
import styles from './surprises.module.css';

/** Scroll window (in the birthday chapter) during which the wish prompt is offered. */
const WINDOW = { fadeIn: [0.214, 0.226], fadeOut: [0.322, 0.334] } as const;
/** Frequencies below this count as "breath" energy. */
const LOW_HZ = 600;

type Phase = 'idle' | 'listening' | 'done';

interface Mic {
  stream: MediaStream;
  ctx: AudioContext;
  raf: number;
}

/** Darkens the world in step with `experience.dim`. */
export function DimVeil() {
  const ref = useRef<HTMLDivElement>(null);
  useProgressFrame(() => applyFade(ref.current, experience.dim * 0.7));
  return <div ref={ref} className={styles.dimVeil} aria-hidden="true" />;
}

function releaseAudio(stream: MediaStream | null, ctx: AudioContext | null): void {
  stream?.getTracks().forEach((t) => t.stop());
  if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
}

function stopMic(mic: Mic | null): void {
  if (!mic) return;
  cancelAnimationFrame(mic.raf);
  releaseAudio(mic.stream, mic.ctx);
}

/**
 * "Make a wish and blow out your candles". Listens to the microphone only
 * after an explicit tap, reads nothing but loudness levels (no recording),
 * and offers a tap-to-blow alternative.
 */
export function WishController() {
  const { wish } = birthdayConfig;
  const panel = useRef<HTMLDivElement>(null);
  const success = useRef<HTMLParagraphElement>(null);
  const mic = useRef<Mic | null>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const phaseRef = useRef<Phase>('idle');
  /** True while a microphone request is in flight (permission prompt open). */
  const starting = useRef(false);
  /** Bumped whenever a blow is abandoned, so late-arriving streams know to stop. */
  const generation = useRef(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState<string | null>(null);

  const updatePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  /** Abandon an unfinished blow: release the mic and let the flames and light settle back. */
  const abandon = useCallback(() => {
    generation.current += 1;
    stopMic(mic.current);
    mic.current = null;
    timeline.current?.kill();
    timeline.current = null;
    experience.wish.wind = 0;
    experience.wish.progress = 0;
    experience.dim = 0;
    updatePhase('idle');
  }, [updatePhase]);

  useProgressFrame((p) => {
    const open = phaseRef.current !== 'done';
    const fade = smoothstep(Math.min(range(p, ...WINDOW.fadeIn), 1 - range(p, ...WINDOW.fadeOut)));
    applyFade(panel.current, open ? fade : 0, true);
    // Leaving the chapter (or the secret chapter opening) mid-wish.
    const busy = phaseRef.current === 'listening' || starting.current;
    if (busy && (fade === 0 || isAway())) abandon();
    // The wish belongs to the cake: its last words do not follow her into the next chapter.
    if (phaseRef.current === 'done' && timeline.current && (fade === 0 || isAway())) {
      timeline.current.progress(1);
      timeline.current = null;
    }
  });

  const celebrate = useCallback(() => {
    stopMic(mic.current);
    mic.current = null;
    updatePhase('done');
    const reduced = experience.motion < 1;
    timeline.current?.kill();
    const tl = gsap.timeline();
    tl.to(experience.wish, { wind: 0, progress: 1, duration: 0.4 }, 0)
      .to(experience, { dim: 0.75, duration: 0.7, ease: 'power2.out' }, 0)
      .to(experience.wish, { burst: 1, duration: reduced ? 2.6 : 5, ease: 'none' }, 0.9)
      .to(experience, { glow: 1, duration: 0.8, ease: 'power2.out' }, 0.9)
      .to(experience, { dim: 0, duration: 2.6, ease: 'power2.inOut' }, 1.4)
      .to(experience, { glow: 0, duration: 2.4, ease: 'power2.in' }, 2.6)
      .fromTo(success.current, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: 'power3.out' }, 1.3)
      .to(success.current, { autoAlpha: 0, duration: 1.4 }, reduced ? 5 : 7.5);
    timeline.current = tl;
  }, [updatePhase]);

  const listen = useCallback(async () => {
    // One request at a time: a double tap must never open a second, orphaned stream.
    if (starting.current || mic.current) return;
    setNote(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setNote(wish.micUnavailable);
      return;
    }
    starting.current = true;
    const gen = generation.current;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
      });
      if (gen !== generation.current) {
        releaseAudio(stream, null);
        return;
      }
      ctx = new AudioContext();
      await ctx.resume();
      if (gen !== generation.current) {
        releaseAudio(stream, ctx);
        return;
      }
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.25;
      // Analysed only: the source is never connected to a recorder or the speakers.
      ctx.createMediaStreamSource(stream).connect(analyser);
      const time = new Float32Array(analyser.fftSize);
      const freq = new Uint8Array(analyser.frequencyBinCount);
      const lowBins = Math.max(2, Math.round((LOW_HZ / (ctx.sampleRate / 2)) * analyser.frequencyBinCount));
      const detector = new BreathDetector();
      let last = performance.now();
      const live = stream;
      mic.current = { stream, ctx, raf: 0 };
      updatePhase('listening');

      const tick = (): void => {
        // This loop belongs to one stream; stop once it has been released or replaced.
        if (mic.current?.stream !== live) return;
        const now = performance.now();
        const dt = (now - last) / 1000;
        last = now;
        analyser.getFloatTimeDomainData(time);
        let sum = 0;
        for (let i = 0; i < time.length; i++) sum += time[i] * time[i];
        analyser.getByteFrequencyData(freq);
        let low = 0;
        let total = 0;
        for (let i = 1; i < freq.length; i++) {
          total += freq[i];
          if (i <= lowBins) low += freq[i] * (freq.length / lowBins) * 0.12;
        }
        const s = detector.feed({ level: Math.sqrt(sum / time.length), lowRatio: total > 0 ? Math.min(1, low / total) : 0, dt });
        experience.wish.wind += (s.strength - experience.wish.wind) * 0.35;
        experience.wish.progress = Math.max(experience.wish.progress, s.progress);
        experience.dim = s.progress * 0.35;
        if (s.progress >= 1) {
          celebrate();
          return;
        }
        mic.current.raf = requestAnimationFrame(tick);
      };
      mic.current.raf = requestAnimationFrame(tick);
    } catch {
      // Permission denied or audio setup failed: release whatever was acquired.
      if (mic.current?.stream === stream) mic.current = null;
      releaseAudio(stream, ctx);
      if (gen === generation.current) {
        setNote(wish.micUnavailable);
        updatePhase('idle');
      }
    } finally {
      starting.current = false;
    }
  }, [wish.micUnavailable, celebrate, updatePhase]);

  /** No microphone: a soft simulated breath. */
  const tapToBlow = useCallback(() => {
    stopMic(mic.current);
    mic.current = null;
    timeline.current?.kill();
    const tl = gsap.timeline({ onComplete: celebrate });
    tl.to(experience.wish, { wind: 0.95, duration: 0.35, ease: 'power2.out' })
      .to(experience.wish, { progress: 1, duration: 1.7, ease: 'power1.in' }, 0.15)
      .to(experience, { dim: 0.35, duration: 1.7 }, 0.15);
    timeline.current = tl;
    updatePhase('listening');
  }, [celebrate, updatePhase]);

  useEffect(() => () => {
    // Unmounting (even with a permission prompt still open): any late stream is discarded.
    generation.current += 1;
    stopMic(mic.current);
    mic.current = null;
    timeline.current?.kill();
  }, []);

  return (
    <>
      <div ref={panel} className={styles.wishPanel} role="group" aria-label="Birthday wish">
        <p className={styles.wishPrompt}><HeartText>{wish.prompt}</HeartText></p>
        {phase === 'listening' && mic.current ? (
          <div className={styles.wishButtons}>
            <span className={styles.wishListening} role="status">
              <span className={styles.wishMeter} aria-hidden="true" />
              {wish.listening}
            </span>
            <button type="button" className={styles.ghostPill} onClick={tapToBlow}>{wish.tapButton}</button>
          </div>
        ) : (
          <div className={styles.wishButtons}>
            <button type="button" className={styles.goldPill} onClick={listen} disabled={phase === 'listening'}>
              {wish.micButton}
              <CandleIcon />
            </button>
            <button type="button" className={styles.ghostPill} onClick={tapToBlow} disabled={phase === 'listening'}>
              {wish.tapButton}
            </button>
          </div>
        )}
        <p className={styles.wishNote} role={note ? 'status' : undefined}>{note ?? wish.privacyNote}</p>
      </div>
      <p ref={success} className={styles.wishSuccess} role="status">
        <span className={ui.goldText}>{wish.success}</span>
      </p>
    </>
  );
}
