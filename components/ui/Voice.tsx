'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VoiceRecording } from '@/config/types';
import { audioFileAvailable, startVoice } from '@/lib/audio';
import { activeIndex, resolveCues } from '@/lib/voiceSync';
import styles from './surprises.module.css';

type PlayState = 'idle' | 'playing' | 'paused' | 'ended';

export interface Voice {
  /** False until the recording is confirmed to exist (then controls are shown). */
  available: boolean;
  state: PlayState;
  /** Index of the line being read, or -1. */
  active: number;
  toggle: () => void;
  replay: () => void;
}

/**
 * Plays a personally recorded voice message (never autoplayed) and reports
 * which line of text is being read, so the letter can follow along.
 */
export function useVoice(voice: VoiceRecording, lines: readonly string[]): Voice {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<PlayState>('idle');
  const [active, setActive] = useState(-1);
  const audio = useRef<HTMLAudioElement | null>(null);
  /** Releases this voice's "speaking" slot (and un-ducks the music); null when silent. */
  const release = useRef<(() => void) | null>(null);
  const lengths = useMemo(() => lines.map((l) => l.length), [lines]);
  const cues = voice.cues;

  const fallSilent = useCallback(() => {
    release.current?.();
    release.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void audioFileAvailable(voice.src).then((ok) => {
      if (!cancelled) setAvailable(ok);
    });
    return () => {
      cancelled = true;
      if (audio.current) {
        audio.current.pause();
        audio.current.src = '';
        audio.current = null;
      }
      fallSilent();
    };
  }, [voice.src, fallSilent]);

  const ensure = useCallback((): HTMLAudioElement => {
    if (audio.current) return audio.current;
    const a = new Audio(voice.src);
    a.preload = 'auto';
    a.addEventListener('timeupdate', () => {
      setActive(activeIndex(a.currentTime, resolveCues(lengths, a.duration, cues)));
    });
    a.addEventListener('ended', () => {
      setState('ended');
      setActive(-1);
      fallSilent();
    });
    audio.current = a;
    return a;
  }, [voice.src, lengths, cues, fallSilent]);

  const play = useCallback(async (from?: number) => {
    const a = ensure();
    if (from !== undefined) a.currentTime = from;
    // Claim the speaking slot once per stretch of playback; another voice that
    // starts later pauses this one through the callback.
    release.current ??= startVoice(() => {
      a.pause();
      setState('paused');
      fallSilent();
    });
    try {
      await a.play();
      setState('playing');
    } catch {
      fallSilent();
      setState('paused');
    }
  }, [ensure, fallSilent]);

  const toggle = useCallback(() => {
    if (state === 'playing') {
      audio.current?.pause();
      fallSilent();
      setState('paused');
      return;
    }
    void play(state === 'ended' ? 0 : undefined);
  }, [state, play]);

  const replay = useCallback(() => {
    void play(0);
  }, [play]);

  return { available, state, active, toggle, replay };
}

interface VoiceControlsProps {
  voice: Voice;
  label: string;
}

/** Small golden play / pause button with a replay option. */
export function VoiceControls({ voice, label }: VoiceControlsProps) {
  if (!voice.available) return null;
  const playing = voice.state === 'playing';
  return (
    <div className={styles.voice}>
      <button
        type="button"
        className={`${styles.voiceButton} ${playing ? styles.voicePlaying : ''}`}
        onClick={voice.toggle}
        aria-pressed={playing}
        aria-label={playing ? `Pause ${label}` : `Play ${label}`}
      >
        {playing ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1" /><rect x="13.4" y="5" width="3.6" height="14" rx="1" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>
        )}
      </button>
      <span className={styles.voiceLabel}>{label}</span>
      {voice.state !== 'idle' && (
        <button type="button" className={styles.voiceReplay} onClick={voice.replay} aria-label={`Replay ${label}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.6h4.6" /></svg>
        </button>
      )}
    </div>
  );
}
