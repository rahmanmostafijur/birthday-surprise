'use client';

import { memo, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { birthdayConfig } from '@/config/birthday';
import { resolveBirthday } from '@/lib/countdown';
import { detectQuality, hasWebGL, prefersReducedMotion } from '@/lib/device';
import { experience } from '@/lib/store';
import { ScrollController } from './ScrollController';
import { SceneBoundary } from './SceneBoundary';
import { StaticExperience } from './StaticExperience';
import { IntroOverlay, StoryOverlay, ReasonsOverlay, FinaleOverlay } from '@/components/ui/Overlays';
import { useCountdown } from '@/components/ui/Countdown';
import { MusicButton } from '@/components/ui/MusicButton';
import { ScrollProgress } from '@/components/ui/ScrollProgress';
import { FlashOverlay } from '@/components/ui/FlashOverlay';
import { GiftReveal } from '@/components/ui/GiftReveal';
import { Loader } from '@/components/ui/Loader';
import { DimVeil, WishController } from '@/components/ui/WishController';
import { KeyHunt } from '@/components/ui/KeyHunt';
import { KeyGuide } from '@/components/ui/KeyGuide';
import { SecretChapter } from '@/components/ui/SecretChapter';
import { hasAllKeys, keyStore } from '@/lib/keys';
import { gateStore } from '@/lib/gate';
import { LockGate } from '@/components/ui/LockGate';

const ExperienceCanvas = dynamic(() => import('./ExperienceCanvas'), { ssr: false });
const Canvas3D = memo(ExperienceCanvas);

/** Which version of the key guide is showing: `end` also offers to skip the hunt. */
type Guide = 'closed' | 'hunt' | 'end';
type Mode = 'pending' | 'webgl' | 'static';

const LOCK_CHECK_MS = 15_000;

/** True once the birthday has arrived (re-checked periodically). */
function useBirthdayArrived(): boolean {
  const [arrived, setArrived] = useState(true);
  useEffect(() => {
    const check = (): void => {
      const now = Date.now();
      const t = resolveBirthday(birthdayConfig.birthday, now);
      setArrived(t.isToday || now >= t.targetMs);
    };
    check();
    const id = window.setInterval(check, LOCK_CHECK_MS);
    return () => window.clearInterval(id);
  }, []);
  return arrived;
}

/** Owns the per-second countdown so only this small subtree re-renders. */
function IntroLayer({ gateOpen }: { gateOpen: boolean }) {
  const { remaining, isToday } = useCountdown(birthdayConfig.birthday);
  return <IntroOverlay remaining={remaining} isToday={isToday} showScrollHint={gateOpen} />;
}

/** Hidden, linear version of the story for screen readers. */
function ScreenReaderStory() {
  const { name, reveal, story, reasons } = birthdayConfig;
  return (
    <div className="sr-only">
      <h1>{`${reveal.greeting} ${name}`}</h1>
      <h2>{story.heading}</h2>
      <ul>
        {story.memories.map((m) => (
          <li key={m.id}>{`${m.date}: ${m.title}. ${m.caption}`}</li>
        ))}
      </ul>
      <h2>{reasons.heading}</h2>
      <ul>
        {[reasons.featured, ...reasons.others].map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </div>
  );
}

export default function BirthdayExperience() {
  const [mode, setMode] = useState<Mode>('pending');
  const [ready, setReady] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftCovers, setGiftCovers] = useState(false);
  const [preview, setPreview] = useState(false);
  const arrived = useBirthdayArrived();
  const locked = birthdayConfig.lockUntilBirthday && !arrived && !preview;
  const gateOpen = useSyncExternalStore(gateStore.subscribe, gateStore.get, gateStore.getServer) === 'open';

  useEffect(() => {
    experience.quality = detectQuality();
    experience.motion = prefersReducedMotion() ? 0.15 : 1;
    setPreview(new URLSearchParams(window.location.search).has('preview'));
    setMode(hasWebGL() ? 'webgl' : 'static');
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  const [guide, setGuide] = useState<Guide>('closed');
  const openGuide = useCallback(() => setGuide('hunt'), []);
  const closeGuide = useCallback(() => setGuide('closed'), []);
  const onSecret = (): void => {
    if (hasAllKeys(keyStore.get())) openSecret();
    else setGuide('end');
  };
  const onSceneFail = useCallback(() => setMode('static'), []);
  const onReady = useCallback(() => setReady(true), []);
  const openGift = useCallback(() => setGiftOpen(true), []);
  const closeGift = useCallback(() => setGiftOpen(false), []);
  const [secretOpen, setSecretOpen] = useState(false);
  const openSecret = useCallback(() => {
    if (hasAllKeys(keyStore.get())) setSecretOpen(true);
  }, []);
  const skipToSecret = useCallback(() => setSecretOpen(true), []);
  const closeSecret = useCallback(() => setSecretOpen(false), []);

  if (mode === 'static') {
    return (
      <>
        <div inert={giftOpen}>
          <StaticExperience locked={locked} onOpenGift={openGift} />
          <MusicButton />
        </div>
        <GiftReveal open={giftOpen} onClose={closeGift} />
      </>
    );
  }

  return (
    <main>
      <ScreenReaderStory />
      {mode === 'webgl' && (
        <SceneBoundary onFail={onSceneFail}>
          <Canvas3D onReady={onReady} paused={giftCovers} />
        </SceneBoundary>
      )}
      <FlashOverlay />
      <div className={`journey-overlays ${secretOpen ? 'journey-overlays-hidden' : ''}`} inert={secretOpen || giftOpen}>
        <IntroLayer gateOpen={gateOpen} />
        {ready && !locked && <LockGate />}
        <StoryOverlay />
        <ReasonsOverlay />
        <FinaleOverlay onOpenGift={openGift} onSecret={onSecret} />
        <WishController />
        <KeyHunt onUnlock={openSecret} onOpenGuide={openGuide} />
        <KeyGuide open={guide !== 'closed'} onClose={closeGuide} onSkip={guide === 'end' ? skipToSecret : undefined} />
        <ScrollProgress />
      </div>
      <DimVeil />
      <SecretChapter open={secretOpen} onClosed={closeSecret} />
      <div inert={giftOpen}>
        <MusicButton />
      </div>
      <ScrollController locked={locked || !ready || !gateOpen} />
      <GiftReveal open={giftOpen} onClose={closeGift} onCovered={setGiftCovers} />
      <Loader ready={ready} />
    </main>
  );
}
