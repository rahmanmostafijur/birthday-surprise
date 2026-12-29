'use client';

import { useProgress } from '@react-three/drei';
import { HeartIcon } from './Icons';
import styles from './ui.module.css';

interface LoaderProps {
  ready: boolean;
}

/** Elegant loading veil shown until every scene is loaded and compiled. */
export function Loader({ ready }: LoaderProps) {
  const { progress } = useProgress();
  const shown = ready ? 1 : Math.min(0.92, progress / 100);
  return (
    <div className={`${styles.loader} ${ready ? styles.loaderHidden : ''}`} aria-hidden={ready} role="status">
      <div className={styles.loaderInner}>
        <span className={styles.loaderHeart} aria-hidden="true"><HeartIcon /></span>
        <span>Preparing something special…</span>
        <div className={styles.loaderBar}>
          <span style={{ transform: `scaleX(${shown})` }} />
        </div>
      </div>
    </div>
  );
}
