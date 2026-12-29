'use client';

import { useEffect, useRef } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { formatBirthdayDate } from '@/lib/countdown';
import { NameText } from './HeartText';
import { HeartIcon, LockIcon, StarIcon } from './Icons';
import { KeyIcon } from './KeyIcon';
import guide from './keyGuide.module.css';
import styles from './welcomeDialog.module.css';

interface WelcomeDialogProps {
  open: boolean;
  /** Before the birthday it says when to come back instead of what to do. */
  locked: boolean;
  onClose: () => void;
}

/** The first thing she sees: when the surprise opens, or how to open it. */
export function WelcomeDialog({ open, locked, onClose }: WelcomeDialogProps) {
  const { welcome, birthday } = birthdayConfig;
  const dialog = useRef<HTMLDialogElement>(null);
  const copy = locked ? welcome.locked : welcome.open;
  const icons = [<KeyIcon key="key" found />, <HeartIcon key="heart" />, <StarIcon key="star" />];

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // Focusing its button may have scrolled a low screen past the title.
      el.scrollTop = 0;
    }
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={guide.guide}
      aria-labelledby="welcome-title"
      onClose={onClose}
      // The panel fills the dialog, so a click on the dialog itself is a click outside.
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
    >
      <div className={guide.panel}>
        {locked && <span className={styles.lock} aria-hidden="true"><LockIcon /></span>}
        <h2 id="welcome-title" className={guide.title}><NameText>{copy.title}</NameText></h2>
        {!locked && <p className={styles.message}><NameText>{welcome.message}</NameText></p>}
        {locked && <p className={styles.date}>{`${welcome.locked.opensPrefix} ${formatBirthdayDate(birthday)}`}</p>}
        <p className={guide.intro}>{copy.intro}</p>
        {!locked && (
          <ol className={guide.list}>
            {welcome.open.steps.map((step, i) => (
              <li key={step.title} className={`${guide.row} ${styles.step}`}>
                {icons[i]}
                <span className={guide.place}>
                  <strong>{step.title}</strong>
                  <span>{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <button type="button" className={guide.start} autoFocus onClick={() => dialog.current?.close()}>
          {copy.closeLabel}
        </button>
      </div>
    </dialog>
  );
}
