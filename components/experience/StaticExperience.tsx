'use client';

import { birthdayConfig } from '@/config/birthday';
import { formatBirthdayDate } from '@/lib/countdown';
import { Countdown, useCountdown } from '@/components/ui/Countdown';
import { LoveLetter } from '@/components/ui/LoveLetter';
import ui from '@/components/ui/ui.module.css';
import styles from './static.module.css';

interface StaticExperienceProps {
  onOpenGift: () => void;
}

/**
 * Fallback when WebGL is unavailable: the same story as an elegant,
 * scrollable page in the visual language of the 3D experience.
 */
export function StaticExperience({ onOpenGift }: StaticExperienceProps) {
  const { name, intro, reveal, story, reasons, gift, footer, birthday } = birthdayConfig;
  const { remaining, isToday } = useCountdown(birthday);

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.lock} aria-hidden="true">🔒</div>
        <h1 className={`${styles.headline} ${ui.goldText}`}>{intro.headline}</h1>
        <div className={styles.countdown}>
          <Countdown remaining={remaining} arrivedLabel={intro.arrivedLine} />
        </div>
        <p className={`${styles.script} ${ui.goldText}`}>
          {isToday ? intro.arrivedLine : `${intro.comeBackPrefix} ${formatBirthdayDate(birthday)}`}
        </p>
      </header>

      <section className={styles.paper}>
        <div className={styles.birthday}>
          <h2 className={styles.title}>
            {reveal.greeting},<br />
            {name} <span className={styles.heart}>♥</span>
          </h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.portrait} src={gift.photo} alt={gift.photoAlt} />
        </div>

        <h2 className={styles.sectionTitle}>{story.heading}</h2>
        <ol className={styles.timeline}>
          {story.memories.map((m) => (
            <li key={m.id} className={styles.memory}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.image} alt={m.alt} />
              <div>
                <strong>{`${m.date} · ${m.title}`}</strong>
                <p>{m.caption}</p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className={styles.sectionTitle}>{reasons.heading}</h2>
        <ul className={styles.reasons}>
          {[reasons.featured, ...reasons.others].map((r, i) => (
            <li key={r} className={i === 0 ? styles.featured : undefined}>{r}</li>
          ))}
        </ul>

        <div className={`${ui.letter} ${styles.letter}`}>
          <LoveLetter />
        </div>

        <button type="button" className={styles.giftButton} onClick={onOpenGift}>
          {gift.buttonLabel} <span aria-hidden="true">🎁</span>
        </button>
        <p className={styles.footer}>{footer}</p>
      </section>
    </main>
  );
}
