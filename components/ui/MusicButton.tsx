'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { createMusicBox, type MusicBox } from '@/lib/musicBox';
import { DUCK_EVENT, audioFileAvailable, isMusicDucked } from '@/lib/audio';
import styles from './ui.module.css';

type Source = 'file' | 'musicBox';

/** Background music drops to this share of its volume while a recorded voice plays. */
const DUCKED = 0.15;

/**
 * Floating music toggle. Never autoplays: audio starts only on click. If the
 * configured file is missing, a gentle generated music-box melody plays.
 */
export function MusicButton() {
  const { music } = birthdayConfig;
  const [playing, setPlaying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const box = useRef<MusicBox | null>(null);
  const source = useRef<Source | null>(null);

  useEffect(() => () => {
    audio.current?.pause();
    box.current?.dispose();
  }, []);

  // Soften the music while a recorded voice message is playing.
  useEffect(() => {
    const onDuck = (e: Event): void => {
      const volume = (e as CustomEvent<boolean>).detail ? music.volume * DUCKED : music.volume;
      if (audio.current) audio.current.volume = volume;
      box.current?.setVolume(volume);
    };
    window.addEventListener(DUCK_EVENT, onDuck);
    return () => window.removeEventListener(DUCK_EVENT, onDuck);
  }, [music.volume]);

  const start = useCallback(async () => {
    // A voice message may already be playing: begin softened if so.
    const volume = isMusicDucked() ? music.volume * DUCKED : music.volume;
    if (source.current === null) {
      source.current = (await audioFileAvailable(music.src)) ? 'file' : 'musicBox';
      if (source.current === 'musicBox') {
        setNote(`Playing a music box tune. Add your song at /public${music.src} to replace it.`);
        window.setTimeout(() => setNote(null), 5000);
      }
    }
    if (source.current === 'file') {
      if (!audio.current) {
        audio.current = new Audio(music.src);
        audio.current.loop = true;
      }
      audio.current.volume = volume;
      try {
        await audio.current.play();
        return;
      } catch {
        source.current = 'musicBox';
      }
    }
    box.current ??= createMusicBox(volume);
    box.current.setVolume(volume);
    await box.current.play();
  }, [music]);

  const toggle = useCallback(async () => {
    if (playing) {
      audio.current?.pause();
      box.current?.pause();
      setPlaying(false);
      return;
    }
    try {
      await start();
      setPlaying(true);
    } catch {
      setNote('Music could not be played on this device.');
      window.setTimeout(() => setNote(null), 4000);
    }
  }, [playing, start]);

  return (
    <>
      <button
        type="button"
        className={`${styles.music} ${playing ? styles.musicPlaying : ''}`}
        onClick={toggle}
        aria-pressed={playing}
        aria-label={playing ? `Pause ${music.title}` : `Play ${music.title}`}
        title={playing ? 'Pause music' : 'Play music'}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" fill="currentColor" fillOpacity="0.25" />
          <circle cx="18" cy="16" r="3" fill="currentColor" fillOpacity="0.25" />        </svg>
      </button>
      {note && <p className={styles.musicNote} role="status">{note}</p>}
    </>
  );
}
