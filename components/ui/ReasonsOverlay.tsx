'use client';

import { useEffect, useRef } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { BEATS } from '@/lib/timeline';
import { PICK_WINDOW, nextPick, reasonDeck } from '@/lib/reasonDeck';
import { holdBetween } from '@/lib/reveal';
import { splitTrailingHeart } from '@/lib/text';
import { applyFade, useProgressFrame } from '@/lib/useProgressFrame';
import ui from './ui.module.css';
import styles from './reasons.module.css';

const setHover = (index: number | null) => (): void => {
  reasonDeck.hover = index;
};

/** Heading of "Reasons I Love You", and the invisible buttons pinned over its 3D notes. */
export function ReasonsOverlay() {
  const heading = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const { reasons } = birthdayConfig;
  const notes = [reasons.featured, ...reasons.others];

  useProgressFrame((p) => {
    const [a, b] = BEATS.reasonsHeading;
    const reading = reasonDeck.picked !== null;
    applyFade(heading.current, holdBetween(p, a - 0.01, a + 0.01, b + 0.04, b + 0.065));
    applyFade(hint.current, reading ? 0 : holdBetween(p, PICK_WINDOW[0], PICK_WINDOW[0] + 0.012, PICK_WINDOW[1] - 0.012, PICK_WINDOW[1]));
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') reasonDeck.picked = null;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div ref={heading} className={ui.heading}>
        <h2 className={ui.goldText}>{reasons.heading}</h2>
        <p>{reasons.subheading}</p>
      </div>
      {notes.map((note, i) => (
        <button
          key={note}
          type="button"
          ref={(el) => {
            if (el) reasonDeck.buttons.set(i, el);
            else reasonDeck.buttons.delete(i);
          }}
          className={styles.note}
          aria-label={`Pick up or put back the note: ${splitTrailingHeart(note).text}`}
          onClick={() => { reasonDeck.picked = nextPick(reasonDeck.picked, i); }}
          onPointerEnter={setHover(i)}
          onPointerLeave={setHover(null)}
          onFocus={setHover(i)}
          onBlur={setHover(null)}
        />
      ))}
      <p ref={hint} className={styles.hint}>{reasons.pickHint}</p>
    </>
  );
}
