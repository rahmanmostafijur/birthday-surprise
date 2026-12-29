import styles from './checkpoint.module.css';

const HEART = 'M100 204C88 190 24 150 24 104c0-26 19-44 42-44 15 0 27 8 34 21 7-13 19-21 34-21 23 0 42 18 42 44 0 46-64 86-76 100z';
const INNER_HEART = 'M100 188C90 176 37 143 37 105c0-19 13-32 30-32 14 0 25 9 33 25 8-16 19-25 33-25 17 0 30 13 30 32 0 38-53 71-63 83z';

/**
 * The golden heart lock and its key, drawn for the password dialog. The
 * dialog's data-unlocked attribute turns the key and lifts the shackle.
 */
export function HeartLock() {
  return (
    <svg className={styles.lock} viewBox="0 0 200 280" aria-hidden="true">
      <defs>
        <linearGradient id="checkpoint-gold" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset="0.35" stopColor="#f4d091" />
          <stop offset="0.7" stopColor="#d1925a" />
          <stop offset="1" stopColor="#8d5433" />
        </linearGradient>
        <radialGradient id="checkpoint-velvet" cx="0.5" cy="0.42" r="0.65">
          <stop offset="0" stopColor="#7c2546" />
          <stop offset="0.6" stopColor="#3d1433" />
          <stop offset="1" stopColor="#1b0c24" />
        </radialGradient>
        <radialGradient id="checkpoint-light">
          <stop offset="0" stopColor="#fff0cf" />
          <stop offset="0.4" stopColor="#ffcb83" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffcb83" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className={styles.shackle}>
        <path d="M66 78V48a34 34 0 0 1 68 0v30" fill="none" stroke="#6f3f2a" strokeWidth="15" strokeLinecap="round" />
        <path d="M66 78V48a34 34 0 0 1 68 0v30" fill="none" stroke="url(#checkpoint-gold)" strokeWidth="11" strokeLinecap="round" />
      </g>

      <path d={HEART} fill="url(#checkpoint-gold)" stroke="#6f3f2a" strokeWidth="1.5" />
      <path d={INNER_HEART} fill="url(#checkpoint-velvet)" stroke="#8d5433" strokeWidth="1.5" />
      <g fill="none" stroke="#e8bb72" strokeWidth="1.3" strokeLinecap="round" opacity="0.8">
        <path d="M54 100c2-12 18-12 18-2 0 7-9 7-9 1M54 100c-1 16 11 25 20 33" />
        <path d="M146 100c-2-12-18-12-18-2 0 7 9 7 9 1M146 100c1 16-11 25-20 33" />
      </g>
      <circle className={styles.light} cx="100" cy="126" r="52" fill="url(#checkpoint-light)" />
      <path d="M100 112a10 10 0 0 1 5 18.6L108 150H92l3-19.4A10 10 0 0 1 100 112z" fill="#14070f" stroke="url(#checkpoint-gold)" strokeWidth="2.5" />

      <g className={styles.key}>
        <g className={styles.keyTurn} fill="none" stroke="url(#checkpoint-gold)" strokeLinecap="round" strokeLinejoin="round">
          <path d="M100 206v-62.1" stroke="#f4d091" strokeWidth="5" />
          <path d="M101 150h10v7h-10M101 163h7" stroke="#f4d091" strokeWidth="4" />
          <path d="M100 206c-7-11-22-8-22 6 0 12 14 18 22 27 8-9 22-15 22-27 0-14-15-17-22-6z" strokeWidth="5" />
        </g>
      </g>
    </svg>
  );
}
