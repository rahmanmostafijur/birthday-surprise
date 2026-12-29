'use client';

import { useCallback } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { gateRefs } from '@/lib/gate';
import styles from './surprises.module.css';

/** Before the birthday the golden key cannot be used: touching it says when it can. */
export function LockedKey({ onTouch }: { onTouch: () => void }) {
  const register = useCallback((el: HTMLButtonElement | null) => {
    gateRefs.button = el;
  }, []);

  return (
    <button
      ref={register}
      type="button"
      className={styles.gateKey}
      style={{ cursor: 'pointer' }}
      aria-label={birthdayConfig.welcome.locked.keyLabel}
      aria-haspopup="dialog"
      onClick={onTouch}
    />
  );
}
