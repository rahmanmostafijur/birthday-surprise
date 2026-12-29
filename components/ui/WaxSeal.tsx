import { useId } from 'react';
import styles from './letter.module.css';

/** Outline of a hand-poured seal: never quite round. */
const POUR = 'M60 5c14-3 26 4 35 12s19 19 19 34-1 25-10 37-23 25-41 25-32-5-42-17S4 74 5 57 13 28 23 19 46 8 60 5z';
const HEART = 'M60 84S35 68.5 35 50.5A14 14 0 0 1 60 42a14 14 0 0 1 25 8.5C85 68.5 60 84 60 84z';

/** The seal's relief, lit by one lamp from the upper left through an SVG lighting filter. */
function Relief({ filter }: { filter: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <g filter={`url(#${filter})`}>
        <path d={POUR} fill="#9c1730" />
        <circle cx="60" cy="59" r="38" fill="none" stroke="#7d0e24" strokeWidth="4.5" />
        <path d={HEART} fill="#b32038" stroke="#6d0a1d" strokeWidth="3" />
      </g>
    </svg>
  );
}

/** Crimson wax with a heart pressed into it, in two halves that break apart. */
export function WaxSeal() {
  const id = `wax-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <>
      <svg width="0" height="0" className={styles.sealDefs} aria-hidden="true">
        <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feColorMatrix
            in="SourceGraphic"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 0 0 0 0"
            result="height"
          />
          <feGaussianBlur in="height" stdDeviation="2.1" result="soft" />
          <feSpecularLighting in="soft" surfaceScale="7" specularConstant="0.95" specularExponent="26" lightingColor="#ffd9c4" result="shine">
            <feDistantLight azimuth="230" elevation="48" />
          </feSpecularLighting>
          <feDiffuseLighting in="soft" surfaceScale="6" diffuseConstant="1.25" lightingColor="#ffe9e2" result="shade">
            <feDistantLight azimuth="230" elevation="56" />
          </feDiffuseLighting>
          <feComposite in="SourceGraphic" in2="shade" operator="arithmetic" k1="1" k2="0.08" result="body" />
          <feComposite in="shine" in2="body" operator="arithmetic" k2="0.75" k3="1" result="lit" />
          <feComposite in="lit" in2="SourceAlpha" operator="in" />
        </filter>
      </svg>
      <span data-half="l" className={`${styles.sealHalf} ${styles.sealHalfL}`}><Relief filter={id} /></span>
      <span data-half="r" className={`${styles.sealHalf} ${styles.sealHalfR}`}><Relief filter={id} /></span>
      <span data-crack className={styles.sealCrack} />
    </>
  );
}
