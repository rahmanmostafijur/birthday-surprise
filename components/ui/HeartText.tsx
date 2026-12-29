import { Fragment } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { splitTrailingHeart } from '@/lib/text';
import { HeartIcon } from './Icons';
import styles from './ui.module.css';

/** Text in which her name never breaks across two lines at its hyphen. */
export function NameText({ children }: { children: string }) {
  const { name } = birthdayConfig;
  return children.split(name).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && <span className={styles.keepTogether}>{name}</span>}
      {part}
    </Fragment>
  ));
}

/**
 * Text from the config whose trailing ❤️ is drawn as our own heart, instead of
 * each device's emoji. The heart is kept beside the last word, so it can never
 * wrap onto a line by itself.
 */
export function HeartText({ children }: { children: string }) {
  const { text, hasHeart } = splitTrailingHeart(children);
  if (!hasHeart) return <NameText>{children}</NameText>;
  const lastSpace = text.lastIndexOf(' ') + 1;
  return (
    <>
      <NameText>{text.slice(0, lastSpace)}</NameText>
      <span className={styles.keepTogether}>
        {text.slice(lastSpace)} <HeartIcon />
      </span>
    </>
  );
}
