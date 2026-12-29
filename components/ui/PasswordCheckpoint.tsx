'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type SyntheticEvent } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { checkpointStore, isPassword } from '@/lib/checkpoint';
import { experience } from '@/lib/store';
import { HeartLock } from './HeartLock';
import { HeartText } from './HeartText';
import { CloseIcon } from './Icons';
import { useSparkles } from './useSparkles';
import styles from './checkpoint.module.css';

/** Time to watch the lock open and read the message. */
const UNLOCKED_MS = 5200;
/** Matches the leaving transition in checkpoint.module.css. */
const LEAVE_MS = 600;
/** The key has turned: the gold bursts out as the shackle lifts. */
const BURST_MS = 1000;
const QUIET_SPARKLES = { burst: 0, ambient: 34, scattered: true };
const GOLDEN_BURST = { burst: 260, ambient: 60, originY: 0.38 };
/** A phone's keyboard hides far more of the page than this; its address bar hides less. */
const KEYBOARD_MIN_PX = 150;
const SHAKE = [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

/**
 * A phone's keyboard lies over the page without resizing it. Keeps the dialog
 * in the part that is still visible, with the input, the error and the button.
 */
function followKeyboard(dialog: HTMLDialogElement): () => void {
  const view = window.visualViewport;
  if (!view) return () => undefined;
  const place = (): boolean => {
    // Zooming in shrinks the visible part too, but hides nothing.
    const covered = view.scale === 1 && window.innerHeight - view.height > KEYBOARD_MIN_PX;
    dialog.style.top = covered ? `${view.offsetTop}px` : '';
    dialog.style.height = covered ? `${view.height}px` : '';
    return covered;
  };
  const fit = (): void => {
    if (place()) dialog.querySelector('form')?.scrollIntoView({ block: 'center' });
  };
  view.addEventListener('resize', fit);
  view.addEventListener('scroll', place);
  return () => {
    view.removeEventListener('resize', fit);
    view.removeEventListener('scroll', place);
    dialog.style.top = '';
    dialog.style.height = '';
  };
}

interface PasswordCheckpointProps {
  open: boolean;
  /** The dialog has gone, with or without the right password. */
  onClosed: () => void;
}

/** The secret password that waits after the first golden key. */
export function PasswordCheckpoint({ open, onClosed }: PasswordCheckpointProps) {
  const copy = birthdayConfig.keys.checkpoint;
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const quiet = useRef<HTMLCanvasElement>(null);
  const gold = useRef<HTMLCanvasElement>(null);
  const timers = useRef<number[]>([]);
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [burst, setBurst] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useSparkles(quiet, open, QUIET_SPARKLES);
  useSparkles(gold, open && burst, GOLDEN_BURST);

  const after = useCallback((ms: number, run: () => void) => {
    timers.current = [...timers.current, window.setTimeout(run, ms)];
  }, []);

  useEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;
    setTyped('');
    setWrong(false);
    setUnlocked(false);
    setBurst(false);
    setLeaving(false);
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    el.showModal();
    const stopFollowing = followKeyboard(el);
    // On a phone the keyboard would cover the scene before she has seen it.
    const hasKeyboard = window.matchMedia('(pointer: fine)').matches;
    (hasKeyboard ? input.current : title.current)?.focus();
    return () => {
      stopFollowing();
      html.style.overflow = overflow;
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
      if (el.open) el.close();
    };
  }, [open]);

  const leave = useCallback(() => {
    setLeaving(true);
    after(LEAVE_MS, () => dialog.current?.close());
  }, [after]);

  const onCancel = (e: SyntheticEvent): void => {
    e.preventDefault();
    leave();
  };

  const onType = (e: ChangeEvent<HTMLInputElement>): void => {
    setTyped(e.target.value);
    setWrong(false);
  };

  const onSubmit = (e: FormEvent): void => {
    e.preventDefault();
    if (unlocked || leaving) return;
    if (!isPassword(typed, copy.password)) {
      setWrong(true);
      input.current?.focus();
      if (experience.motion === 1) field.current?.animate(SHAKE, { duration: 420, easing: 'ease-out' });
      return;
    }
    // Remembered at once, so even a refresh during the animation keeps it.
    checkpointStore.open();
    input.current?.blur();
    setUnlocked(true);
    message.current?.focus();
    after(BURST_MS, () => setBurst(true));
    after(UNLOCKED_MS, leave);
  };

  return (
    <dialog
      ref={dialog}
      className={styles.checkpoint}
      data-unlocked={unlocked}
      data-leaving={leaving}
      aria-labelledby="checkpoint-title"
      aria-describedby="checkpoint-message"
      onCancel={onCancel}
      onClose={onClosed}
    >
      <canvas ref={quiet} className={styles.sparkles} aria-hidden="true" />
      <div className={styles.panel}>
        <button type="button" className={styles.close} aria-label={copy.closeLabel} onClick={leave}><CloseIcon /></button>
        <HeartLock />
        <div className={styles.stack}>
          <div className={styles.ask} inert={unlocked}>
            <h2 ref={title} id="checkpoint-title" className={styles.title} tabIndex={-1}><HeartText>{copy.title}</HeartText></h2>
            <p id="checkpoint-message" className={styles.message}>{copy.message}</p>
            <form className={styles.form} onSubmit={onSubmit} noValidate>
              <div ref={field}>
                <input
                  ref={input}
                  className={styles.input}
                  type="text"
                  value={typed}
                  onChange={onType}
                  placeholder={copy.placeholder}
                  aria-label={copy.inputLabel}
                  aria-invalid={wrong}
                  aria-describedby="checkpoint-error"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                />
              </div>
              <p id="checkpoint-error" className={styles.error} role="status">{wrong ? copy.wrongMessage : ''}</p>
              <button type="submit" className={styles.submit}>{copy.buttonLabel}</button>
            </form>
          </div>
          <p ref={message} className={styles.unlocked} role="status" tabIndex={-1}>
            {unlocked && <HeartText>{copy.unlockedMessage}</HeartText>}
          </p>
        </div>
      </div>
      <canvas ref={gold} className={styles.sparkles} aria-hidden="true" />
    </dialog>
  );
}
