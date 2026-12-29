'use client';

import { useRef, useState } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { BEATS, clamp01, memoryFocus, smoothstep } from '@/lib/timeline';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import { holdBetween } from '@/lib/reveal';
import { MEMORY_SIDE } from '@/lib/world';
import ui from './ui.module.css';
import styles from './story.module.css';

/** How much earlier each line of a page arrives than the one below it. */
const LINE_STAGGER = 0.16;
const LINE_COUNT = 3;

/** "Our Story": every memory is an open book, its photograph on one page and its words on the other. */
export function StoryOverlay() {
  const heading = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const lastIndex = useRef(0);
  const { story } = birthdayConfig;

  useProgressFrame((p) => {
    const [a, b] = BEATS.storyHeading;
    applyFade(heading.current, holdBetween(p, a - 0.015, a + 0.005, b - 0.01, b));
    const f = memoryFocus(p);
    if (f.index >= 0 && f.index !== lastIndex.current) {
      lastIndex.current = f.index;
      setIndex(f.index);
    }
    const shown = f.index >= 0 ? smoothstep(Math.min(1, f.strength * 1.6)) : 0;
    applyFade(page.current, Math.min(1, shown * 1.5));
    // The words are written in line by line as the photograph settles.
    for (let i = 0; i < LINE_COUNT; i++) {
      page.current?.style.setProperty(`--line-${i}`, clamp01((shown - i * LINE_STAGGER) / (1 - LINE_COUNT * LINE_STAGGER)).toFixed(3));
    }
  });

  const memory = story.memories[index];
  return (
    <>
      <div ref={heading} className={ui.heading}>
        <h2 className={ui.goldText}>{story.heading}</h2>
        <p>{story.subheading}</p>
      </div>
      {memory && (
        <div ref={page} className={styles.page} data-photo={MEMORY_SIDE[index] < 0 ? 'left' : 'right'} aria-live="polite">
          <p className={styles.title}><span className={ui.goldText}>{memory.title}</span></p>
          <span className={styles.rule} aria-hidden="true" />
          <p className={styles.caption}>{memory.caption}</p>
        </div>
      )}
    </>
  );
}
