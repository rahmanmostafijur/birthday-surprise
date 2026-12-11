'use client';

import { useRef } from 'react';
import { BEATS, bell } from '@/lib/timeline';
import { experience } from '@/lib/store';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import styles from './ui.module.css';

/** The golden flash as the heart bursts open, bridging chapters 1 and 2. */
export function FlashOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  useProgressFrame((p) => {
    const [a, b] = BEATS.flash;
    const peak = a + (b - a) * 0.5;
    const strength = experience.motion < 1 ? 0.7 : 1;
    applyFade(ref.current, bell(p, a, peak, b) * strength);
  });
  return <div ref={ref} className={styles.flash} aria-hidden="true" />;
}
