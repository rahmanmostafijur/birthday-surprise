'use client';

import { useEffect, useState } from 'react';
import type { BirthdayDate } from '@/config/types';
import { getRemaining, pad2, resolveBirthday, type Remaining } from '@/lib/countdown';
import styles from './ui.module.css';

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

interface CountdownProps {
  remaining: Remaining | null;
  arrivedLabel: string;
}

export function Countdown({ remaining, arrivedLabel }: CountdownProps) {
  if (remaining?.isComplete) {
    return <p className={`${styles.arrived} ${styles.goldText}`}>{arrivedLabel}</p>;
  }
  return (
    <div className={styles.countdown} role="timer" aria-live="off" aria-label="Time until the birthday">
      {UNITS.map(([key, label]) => (
        <div key={key} className={styles.unit}>
          <span className={`${styles.digits} ${styles.goldText}`} suppressHydrationWarning>
            {remaining ? pad2(remaining[key] as number) : '--'}
          </span>
          <span className={styles.label}>{label}</span>
        </div>
      ))}
    </div>
  );
}
