import type { SVGProps } from 'react';
import styles from './ui.module.css';

/** One hand for every icon: 24px grid, 1.6 stroke, rounded ends. */
function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1.2em"
      height="1.2em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  );
}

const HEART_PATH = 'M12 20.5s-8.2-5-8.2-11A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.2 3.1c0 6-8.2 11-8.2 11z';

/** A small filled heart that sits in a line of text and takes its size. */
export function HeartIcon() {
  return (
    <Icon className={styles.heartIcon} width="0.8em" height="0.8em" fill="currentColor" stroke="none">
      <path d={HEART_PATH} />
    </Icon>
  );
}

export function GiftIcon() {
  return (
    <Icon>
      <path d="M4.5 12v8h15v-8M3 8h18v4H3zM12 8v12" />
      <path d="M12 8C10.6 4 6.4 3.4 6.4 5.9 6.4 7.6 9 8 12 8zM12 8c1.4-4 5.6-4.6 5.6-2.1C17.6 7.6 15 8 12 8z" />
    </Icon>
  );
}

export function MicIcon() {
  return (
    <Icon>
      <path d="M12 3a3 3 0 0 1 3 3v5.5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" fill="currentColor" fillOpacity="0.25" />
      <path d="M5.8 11.2a6.2 6.2 0 0 0 12.4 0M12 17.4v3.4M8.8 20.8h6.4" />
    </Icon>
  );
}

export function LockIcon() {
  return (
    <Icon>
      <path d="M8.2 9.2V7a3.8 3.8 0 0 1 7.6 0v2.2" />
      <path d={HEART_PATH} transform="translate(1.2 3.6) scale(0.9)" fill="currentColor" fillOpacity="0.2" />
    </Icon>
  );
}

export function BackIcon() {
  return (
    <Icon width="1.1em" height="1.1em">
      <path d="M19 12H5.5M11 6l-6 6 6 6" />
    </Icon>
  );
}

export function StarIcon() {
  return (
    <Icon>
      <path d="M12 2.5c.7 5.6 3.2 8.2 9 9.5-5.8 1.3-8.3 3.9-9 9.5-.7-5.6-3.2-8.2-9-9.5 5.8-1.3 8.3-3.9 9-9.5z" fill="currentColor" fillOpacity="0.3" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  );
}
