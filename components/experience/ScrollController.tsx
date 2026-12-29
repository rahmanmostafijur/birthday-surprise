'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { experience } from '@/lib/store';

/** Total scroll distance of the journey, in viewport heights. */
const TRACK_VH = 1000;

interface ScrollControllerProps {
  locked: boolean;
  /** How far the journey can be scrolled for now, 0..1. */
  limit: number;
}

/**
 * The master timeline. A tall invisible track gives the page its scroll
 * length; ScrollTrigger scrubs one tween of `experience.progress` 0 → 1, and
 * everything else (camera, lights, objects, overlays) derives from it. While a
 * chapter's key is missing the track, and so the page, ends at that chapter;
 * the scroll distance of the journey itself never changes.
 */
export function ScrollController({ locked, limit }: ScrollControllerProps) {
  const track = useRef<HTMLDivElement>(null);
  const height = locked ? 100 : 100 + (TRACK_VH - 100) * limit;
  const heightNow = useRef(height);
  heightNow.current = height;

  useEffect(() => {
    if (locked || !track.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const state = { p: experience.progress };
    const reduced = experience.motion < 1;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: track.current,
        start: 'top top',
        end: () => {
          const full = ((track.current?.offsetHeight ?? 0) / heightNow.current) * TRACK_VH;
          experience.scrollLength = full - window.innerHeight;
          return `+=${experience.scrollLength}`;
        },
        scrub: reduced ? 0.4 : 1.3,
        onUpdate: (self) => {
          experience.scroll = self.progress;
        },
      },
    });
    tl.to(state, {
      p: 1,
      ease: 'none',
      duration: 1,
      onUpdate: () => {
        experience.progress = state.p;
      },
    });

    return () => {
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, [locked]);

  useEffect(() => {
    if (!locked) return;
    window.scrollTo(0, 0);
    experience.progress = 0;
  }, [locked]);

  return <div ref={track} style={{ height: `${height}vh` }} aria-hidden="true" />;
}
