'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { experience } from './store';

/**
 * Runs `callback(progress)` on every GSAP tick without re-rendering React.
 * Used by DOM overlays to follow the scroll timeline.
 */
export function useProgressFrame(callback: (progress: number) => void): void {
  const cb = useRef(callback);
  cb.current = callback;

  useEffect(() => {
    const tick = (): void => cb.current(experience.progress);
    gsap.ticker.add(tick);
    tick();
    return () => gsap.ticker.remove(tick);
  }, []);
}

/** Sets opacity / visibility / pointer-events in one place. */
export function applyFade(el: HTMLElement | null, opacity: number, interactive = false): void {
  if (!el) return;
  const o = opacity < 0.005 ? 0 : opacity > 0.995 ? 1 : opacity;
  el.style.opacity = String(o);
  el.style.visibility = o === 0 ? 'hidden' : 'visible';
  if (interactive) el.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
}
