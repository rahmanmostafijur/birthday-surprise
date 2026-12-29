'use client';

import { useEffect, useState } from 'react';
import type { BirthdayDate } from '@/config/types';
import { getRemaining, pad2, resolveBirthday, type Remaining } from '@/lib/countdown';
import ui from './ui.module.css';
import styles from './countdown.module.css';

const UNITS: Array<[keyof Remaining, string]> = [
  ['days', 'Days'],
  ['hours', 'Hrs'],
  ['minutes', 'Min'],
  ['seconds', 'Sec'],
];

/** Live state of the countdown, updated once per second. */
export function useCountdown(birthday: BirthdayDate): { remaining: Remaining | null; isToday: boolean } {
  const [state, setState] = useState<{ remaining: Remaining | null; isToday: boolean }>({ remaining: null, isToday: false });

  useEffect(() => {
    const tick = (): void => {
      const now = Date.now();
      const target = resolveBirthday(birthday, now);
      setState({ remaining: getRemaining(target.targetMs, now), isToday: target.isToday });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [birthday]);

  return state;
}

/**
 * One lacquered tile of a split-flap clock. When its number changes, the upper
 * leaf falls to show the new one, as on an old station board. With reduced
 * motion the `still` leaf stands in and the number simply changes.
 */
function FlipTile({ value }: { value: string }) {
  const [shown, setShown] = useState({ now: value, before: value });
  if (value !== shown.now) setShown({ now: value, before: shown.now });
  const { now, before } = shown;
  const face = (text: string) => <span className={styles.digits} suppressHydrationWarning>{text}</span>;

  return (
    <span className={styles.tile}>
      <span className={styles.srValue} suppressHydrationWarning>{now}</span>
      <span aria-hidden="true" className={`${styles.leaf} ${styles.upper}`}>{face(now)}</span>
      <span aria-hidden="true" className={`${styles.leaf} ${styles.lower} ${styles.before}`}>{face(before)}</span>
      <span aria-hidden="true" className={`${styles.leaf} ${styles.lower} ${styles.still}`}>{face(now)}</span>
      {before !== now && (
        <span key={now} aria-hidden="true" className={styles.flap}>
          <span className={`${styles.leaf} ${styles.upper} ${styles.falling}`}>{face(before)}</span>
          <span className={`${styles.leaf} ${styles.lower} ${styles.landing}`}>{face(now)}</span>
        </span>
      )}
    </span>
  );
}

interface CountdownProps {
  remaining: Remaining | null;
  arrivedLabel: string;
}

export function Countdown({ remaining, arrivedLabel }: CountdownProps) {
  if (remaining?.isComplete) {
    return <p className={`${ui.arrived} ${ui.goldText}`}>{arrivedLabel}</p>;
  }
  return (
    <div className={styles.countdown} role="timer" aria-live="off" aria-label="Time until the birthday">
      {UNITS.map(([key, label]) => (
        <div key={key} className={styles.unit}>
          <FlipTile value={remaining ? pad2(remaining[key] as number) : '--'} />
          <span className={styles.label}>{label}</span>
        </div>
      ))}
    </div>
  );
}
