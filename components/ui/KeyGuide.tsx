'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { KEY_IDS, KEY_VIEWPOINTS, keyStore, type KeyId } from '@/lib/keys';
import { KeyIcon } from './KeyIcon';
import styles from './keyGuide.module.css';

/** Scrolls the journey to the place where a key can be seen. */
function travelTo(id: KeyId): void {
  const length = document.documentElement.scrollHeight - window.innerHeight;
  window.scrollTo({ top: length * KEY_VIEWPOINTS[id] });
}

interface KeyGuideProps {
  open: boolean;
  onClose: () => void;
  /** Offered once the whole journey has been seen: opens the chapter without the missing keys. */
  onSkip?: () => void;
}

/** Explains the golden-key hunt: what to do, what it opens, and where each key hides. */
export function KeyGuide({ open, onClose, onSkip }: KeyGuideProps) {
  const { guide } = birthdayConfig.keys;
  const found = useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const showKey = (id: KeyId): void => {
    dialog.current?.close();
    travelTo(id);
  };

  return (
    <dialog
      ref={dialog}
      className={styles.guide}
      aria-labelledby="key-guide-title"
      onClose={onClose}
      // The panel fills the dialog, so a click on the dialog itself is a click outside.
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
    >
      <div className={styles.panel}>
        <h2 id="key-guide-title" className={styles.title}>{guide.title}</h2>
        <p className={styles.intro}>{guide.intro}</p>
        <ol className={styles.list}>
          {KEY_IDS.map((id) => {
            const isFound = found.includes(id);
            return (
              <li key={id} className={styles.row}>
                <KeyIcon found={isFound} />
                <span className={styles.place}>
                  <strong>{guide.places[id].name}</strong>
                  <span>{guide.places[id].hint}</span>
                </span>
                {isFound ? (
                  <span className={styles.found}>{guide.foundLabel}</span>
                ) : (
                  <button type="button" className={styles.show} aria-label={`${guide.showLabel}: ${guide.places[id].name}`} onClick={() => showKey(id)}>
                    {guide.showLabel}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <button type="button" className={styles.start} autoFocus onClick={() => dialog.current?.close()}>
          {guide.closeLabel}
        </button>
        {onSkip && (
          <button type="button" className={styles.skip} onClick={() => { dialog.current?.close(); onSkip(); }}>
            {guide.skipLabel}
          </button>
        )}
      </div>
    </dialog>
  );
}
