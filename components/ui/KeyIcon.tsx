import styles from './surprises.module.css';

/** A tiny golden key: dim until found. */
export function KeyIcon({ found }: { found: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`${styles.keyIcon} ${found ? styles.keyIconOn : ''}`} aria-hidden="true">
      <path d="M12 9.2c-1-1.6-3.6-1.3-3.6.8 0 1.6 2.2 2.9 3.6 4 1.4-1.1 3.6-2.4 3.6-4 0-2.1-2.6-2.4-3.6-.8z" />
      <path d="M12 14v8M12 19.2h2.6M12 21.4h1.8" />
    </svg>
  );
}
