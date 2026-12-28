'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type PointerEvent } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { dispatchGate, gate, gateRefs, gateStore, isOverHole, toNdc } from '@/lib/gate';
import styles from './surprises.module.css';

/** Pointer travel (px) below which a press counts as a tap rather than a drag. */
const TAP_SLOP_PX = 8;

function trackPointer(e: PointerEvent<HTMLButtonElement>): void {
  const p = toNdc(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
  gate.pointer.x = p.x;
  gate.pointer.y = p.y;
}

/**
 * DOM side of the landing gate: an invisible touch target pinned over the 3D
 * key (by LockKey) that turns presses and drags into gate events, plus the
 * hint that tells Priya what to do. A tap without dragging repeats the hint;
 * pressing Enter or Space on the focused key inserts it for keyboard users.
 */
export function LockGate() {
  const phase = useSyncExternalStore(gateStore.subscribe, gateStore.get, gateStore.getServer);
  const { gate: copy } = birthdayConfig;
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [nudges, setNudges] = useState(0);

  const register = useCallback((el: HTMLButtonElement | null) => {
    gateRefs.button = el;
  }, []);

  useEffect(() => () => {
    gate.hover = false;
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>): void => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { x: e.clientX, y: e.clientY, moved: false };
    trackPointer(e);
    dispatchGate('grab');
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>): void => {
    const p = press.current;
    if (!p) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP_PX) p.moved = true;
    trackPointer(e);
  };

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>): void => {
    const p = press.current;
    if (!p) return;
    press.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (p.moved && isOverHole(e.clientX, e.clientY)) gate.near = true;
    dispatchGate('drop');
    if (!p.moved) setNudges((n) => n + 1);
  };

  const onPointerCancel = (): void => {
    if (!press.current) return;
    press.current = null;
    gate.near = false;
    dispatchGate('drop');
  };

  /** Keyboard activation (detail 0) uses the key straight away. */
  const onClick = (e: MouseEvent<HTMLButtonElement>): void => {
    if (e.detail === 0) dispatchGate('auto');
  };

  const setHover = (on: boolean) => () => {
    gate.hover = on;
  };

  if (phase === 'open') return null;
  const busy = phase === 'inserting';

  return (
    <>
      <button
        ref={register}
        type="button"
        className={styles.gateKey}
        aria-label={copy.keyLabel}
        disabled={busy}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClick={onClick}
        onPointerEnter={setHover(true)}
        onPointerLeave={setHover(false)}
        onFocus={setHover(true)}
        onBlur={setHover(false)}
      />
      <p
        key={nudges}
        className={`${styles.gateHint} ${nudges > 0 ? styles.gateHintNudge : ''} ${busy ? styles.gateHintHidden : ''}`}
        aria-live="polite"
      >
        {nudges > 0 ? copy.tapHint : copy.hint}
      </p>
    </>
  );
}
