'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { birthdayConfig } from '@/config/birthday';
import { createMusicBox, type MusicBox } from '@/lib/musicBox';
import { DUCK_EVENT, audioFileAvailable, isMusicDucked } from '@/lib/audio';
import { gateStore } from '@/lib/gate';
import styles from './ui.module.css';

type Source = 'file' | 'musicBox';

/** Background music drops to this share of its volume while a recorded voice plays. */
const DUCKED = 0.15;

/**
 * Floating music toggle. The song begins by itself as the golden key opens the
 * heart, unless the button was used before that. If the configured file is
 * missing, a gentle generated music-box Happy Birthday plays.
 */
export function MusicButton() {
  const { music } = birthdayConfig;
  const [playing, setPlaying] = useState(false);
  /** Shown to visitors only when music cannot play at all. */
  const [note, setNote] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const box = useRef<MusicBox | null>(null);
  const source = useRef<Source | null>(null);
  /** Once the visitor has used the button, music only ever follows the button. */
  const touched = useRef(false);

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
    }
    if (source.current === 'file') {
      if (!audio.current) {
        audio.current = new Audio(music.src);
        audio.current.loop = true;
      }
      audio.current.muted = false;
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

  // Browsers only allow sound that begins in a touch or click. Dropping the key
  // is one, but the heart opens seconds later: ready the song silently on the
  // drop, then let it be heard when the lock opens.
  useEffect(() => {
    void audioFileAvailable(music.src).then((ok) => {
      source.current ??= ok ? 'file' : 'musicBox';
    });
    return gateStore.subscribe(() => {
      if (touched.current) return;
      const phase = gateStore.get();
      if (phase === 'inserting') {
        if (source.current === 'file') {
          const song = audio.current ?? new Audio(music.src);
          song.loop = true;
          song.muted = true;
          audio.current = song;
          void song.play().catch(() => undefined);
        } else {
          box.current ??= createMusicBox(music.volume);
          box.current.unlock();
        }
      } else if (phase === 'open') {
        if (audio.current) audio.current.currentTime = 0;
        // If the browser still refuses, stay quiet: the button is right there.
        start().then(() => setPlaying(true)).catch(() => undefined);
      }
    });
  }, [music, start]);

  const toggle = useCallback(async () => {
    touched.current = true;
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
          <circle cx="18" cy="16" r="3" fill="currentColor" fillOpacity="0.25" />
        </svg>
      </button>
      {note && <p className={styles.musicNote} role="status">{note}</p>}
    </>
  );
}
