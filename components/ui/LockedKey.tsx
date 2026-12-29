'use client';

import { useCallback, useRef, type PointerEvent } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { gateRefs } from '@/lib/gate';
import styles from './surprises.module.css';

/** Pointer travel (px) that turns a tap, which the browser reports as a click, into a drag, which it does not. */
const TAP_SLOP_PX = 8;

/** Before the birthday the golden key cannot be used: touching or dragging it says when it can. */
export function LockedKey({ onTouch }: { onTouch: () => void }) {
  const register = useCallback((el: HTMLButtonElement | null) => {
    gateRefs.button = el;
  }, []);

  const pressed = useRef<{ x: number; y: number } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>): void => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pressed.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>): void => {
    const from = pressed.current;
    pressed.current = null;
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > TAP_SLOP_PX) onTouch();
  };

  return (
    <button
      ref={register}
      type="button"
      className={styles.gateKey}
      style={{ cursor: 'pointer' }}
      aria-label={birthdayConfig.welcome.locked.keyLabel}
      aria-haspopup="dialog"
      onClick={onTouch}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { pressed.current = null; }}
    />
  );
}
