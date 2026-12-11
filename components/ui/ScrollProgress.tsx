'use client';

import { useRef } from 'react';
import { useProgressFrame } from '@/lib/useProgressFrame';
import styles from './ui.module.css';

/** Thin golden line showing how far through the story we are. */
export function ScrollProgress() {
  const fill = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);

  useProgressFrame((p) => {
    if (fill.current) fill.current.style.transform = `scaleX(${p.toFixed(4)})`;
    if (dot.current) dot.current.style.left = `${(p * 100).toFixed(2)}%`;
  });

  return (
    <div className={styles.progress} aria-hidden="true">
      <div ref={fill} className={styles.progressFill} />
      <div ref={dot} className={styles.progressDot} />
    </div>
  );
}
