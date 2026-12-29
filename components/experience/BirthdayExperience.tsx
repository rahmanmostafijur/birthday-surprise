'use client';

import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { birthdayConfig } from '@/config/birthday';
import { hasBirthdayArrived } from '@/lib/countdown';
import { detectQuality, hasWebGL, prefersReducedMotion } from '@/lib/device';
import { experience } from '@/lib/store';
import { ScrollController } from './ScrollController';
import { SceneBoundary } from './SceneBoundary';
import { StaticExperience } from './StaticExperience';
import { IntroOverlay, FinaleOverlay } from '@/components/ui/Overlays';
import { StoryOverlay } from '@/components/ui/StoryOverlay';
import { ReasonsOverlay } from '@/components/ui/ReasonsOverlay';
import { useCountdown } from '@/components/ui/Countdown';
import { MusicButton } from '@/components/ui/MusicButton';
import { ScrollProgress } from '@/components/ui/ScrollProgress';
import { FlashOverlay } from '@/components/ui/FlashOverlay';
import { GiftReveal } from '@/components/ui/GiftReveal';
import { Loader } from '@/components/ui/Loader';
import { DimVeil, WishController } from '@/components/ui/WishController';
import { KeyHunt } from '@/components/ui/KeyHunt';
import { ChapterGate } from '@/components/ui/ChapterGate';
import { KeyGuide } from '@/components/ui/KeyGuide';
import { PasswordCheckpoint } from '@/components/ui/PasswordCheckpoint';
import { ConstellationChapter } from '@/components/ui/ConstellationChapter';
import { SecretChapter } from '@/components/ui/SecretChapter';
import { chapterEnd, keyStore } from '@/lib/keys';
import { checkpointStore, isSecretEarned } from '@/lib/checkpoint';
import { gateStore } from '@/lib/gate';
import { LockGate } from '@/components/ui/LockGate';
import { LockedKey } from '@/components/ui/LockedKey';
import { WelcomeDialog } from '@/components/ui/WelcomeDialog';

const ExperienceCanvas = dynamic(() => import('./ExperienceCanvas'), { ssr: false });
const Canvas3D = memo(ExperienceCanvas);

/** Where she is when she has left the five chapters. */
type Away = 'none' | 'constellation' | 'secret';
type Mode = 'pending' | 'webgl' | 'static';

const LOCK_CHECK_MS = 1000;

/** True once the birthday has arrived (re-checked periodically). */
function useBirthdayArrived(): boolean {
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const check = (): void => setArrived(hasBirthdayArrived(birthdayConfig.birthday, Date.now()));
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
  // Only the page without 3D has its own gift; otherwise it waits in the secret chapter.
  const [giftOpen, setGiftOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const arrived = useBirthdayArrived();
  const locked = birthdayConfig.lockUntilBirthday && !arrived && !preview;
  const gateOpen = useSyncExternalStore(gateStore.subscribe, gateStore.get, gateStore.getServer) === 'open';
  const limit = chapterEnd(useSyncExternalStore(keyStore.subscribe, keyStore.get, keyStore.getServer));

  useEffect(() => {
    experience.quality = detectQuality();
    experience.motion = prefersReducedMotion() ? 0.15 : 1;
    setPreview(new URLSearchParams(window.location.search).has('preview'));
    setMode(hasWebGL() ? 'webgl' : 'static');
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  // Shown once everything has loaded, and again if the birthday arrives while she waits.
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  useEffect(() => {
    if (ready) setWelcomeOpen(true);
  }, [ready, locked]);
  const openWelcome = useCallback(() => setWelcomeOpen(true), []);
  /** Just before the golden key, so that after the welcome Tab leads to it. */
  const beforeKey = useRef<HTMLSpanElement>(null);
  const closeWelcome = useCallback(() => {
    setWelcomeOpen(false);
    // If the key itself opened it, the browser has already gone back there.
    if (document.activeElement === document.body) beforeKey.current?.focus({ preventScroll: true });
  }, []);

  const [guideOpen, setGuideOpen] = useState(false);
  const [askPassword, setAskPassword] = useState(false);
  // Until the secret password is found, every way into the hunt leads to it.
  const openGuide = useCallback(() => {
    if (checkpointStore.isOpen()) setGuideOpen(true);
    else setAskPassword(true);
  }, []);
  const onPasswordClosed = useCallback(() => {
    setAskPassword(false);
    if (checkpointStore.isOpen() && !isSecretEarned()) setGuideOpen(true);
  }, []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const onSecret = (): void => {
    if (isSecretEarned()) openSecret();
    else openGuide();
  };
  const onSceneFail = useCallback(() => setMode('static'), []);
  const onReady = useCallback(() => setReady(true), []);
  const openGift = useCallback(() => setGiftOpen(true), []);
  const closeGift = useCallback(() => setGiftOpen(false), []);
  const [away, setAway] = useState<Away>('none');
  const openSecret = useCallback(() => {
    if (isSecretEarned()) setAway('secret');
    else openGuide();
  }, [openGuide]);
  // May arrive on a timer, so it never replaces something she has opened meanwhile.
  const openConstellation = useCallback(() => {
    if (isSecretEarned()) setAway((now) => (now === 'none' ? 'constellation' : now));
    else openGuide();
  }, [openGuide]);
  const comeBack = useCallback(() => setAway('none'), []);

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
      {!locked && <ScreenReaderStory />}
      {mode === 'webgl' && (
        <SceneBoundary onFail={onSceneFail}>
          <Canvas3D onReady={onReady} />
        </SceneBoundary>
      )}
      <FlashOverlay />
      <div className={`journey-overlays ${away !== 'none' ? 'journey-overlays-hidden' : ''}`} inert={away !== 'none'}>
        <IntroLayer gateOpen={gateOpen} />
        <span ref={beforeKey} tabIndex={-1} className="sr-only" />
        {ready && (locked ? <LockedKey onTouch={openWelcome} /> : <LockGate />)}
        {!locked && (
          <>
            <StoryOverlay />
            <ReasonsOverlay />
            <FinaleOverlay onSecret={onSecret} />
            <WishController />
            <KeyHunt onComplete={openConstellation} onOpenSecret={openSecret} onOpenGuide={openGuide} />
            <ChapterGate onHelp={openGuide} />
            <KeyGuide open={guideOpen} onClose={closeGuide} />
            <PasswordCheckpoint open={askPassword} onClosed={onPasswordClosed} />
            <ScrollProgress />
          </>
        )}
        <WelcomeDialog open={welcomeOpen} locked={locked} onClose={closeWelcome} />
      </div>
      <DimVeil />
      {away === 'constellation' && <ConstellationChapter onClosed={comeBack} onContinue={openSecret} />}
      {!locked && <SecretChapter open={away === 'secret'} onClosed={comeBack} />}
      <MusicButton />
      <ScrollController locked={locked || !ready || !gateOpen} limit={limit} />
      <Loader ready={ready} />
    </main>
  );
}
