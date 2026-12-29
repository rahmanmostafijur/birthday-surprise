import { splitTrailingHeart } from '@/lib/text';
import { HeartIcon } from './Icons';
import styles from './ui.module.css';

/**
 * Text from the config whose trailing ❤️ is drawn as our own heart, instead of
 * each device's emoji. The heart is kept beside the last word, so it can never
 * wrap onto a line by itself.
 */
export function HeartText({ children }: { children: string }) {
  const { text, hasHeart } = splitTrailingHeart(children);
  if (!hasHeart) return children;
  const lastSpace = text.lastIndexOf(' ') + 1;
  return (
    <>
      {text.slice(0, lastSpace)}
      <span className={styles.keepTogether}>
        {text.slice(lastSpace)} <HeartIcon />
      </span>
    </>
  );
}
