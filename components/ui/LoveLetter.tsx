import { birthdayConfig } from '@/config/birthday';
import styles from './ui.module.css';

/** The handwritten letter, read entirely from the config. */
export function LoveLetter() {
  const { salutation, paragraphs, closing, signature } = birthdayConfig.letter;
  return (
    <>
      <p className={styles.letterSalutation}>{salutation}</p>
      {paragraphs.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
      <p className={styles.letterClosing}>
        {closing}
        {signature && (
          <>
            <br />
            {signature}
          </>
        )}
      </p>
      <div className={styles.seal} aria-hidden="true">♥</div>
    </>
  );
}
