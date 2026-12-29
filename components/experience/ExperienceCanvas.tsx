'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { SceneManager } from './SceneManager';
import { Effects, type Antialias } from './Effects';
import { BUDGET } from '@/lib/device';
import { experience } from '@/lib/store';

const DPR_STEP = 0.25;
const MAX_DPR = 2;
/**
 * Resolution floor on dense screens. Ordinary screens never drop below their
 * own pixels: a stretched picture blurs everything, and it would stay that way.
 */
const MIN_DPR = 1.25;
const TRANSMISSION_SCALE = 0.5;

/**
 * Frame-rate band [decline below, incline above]; on a 60 Hz screen 50 fps
 * already judders. drei counts one extra frame per sample window, so with
 * 500 ms windows its readings run ~2 fps high: 58 means "below ~56 real fps".
 */
const MONITOR_WINDOW_MS = 500;
const MONITOR_SAMPLES = 6;
const monitorBounds = (refreshRate: number): [number, number] =>
  refreshRate > 100 ? [62, 100] : [58, 61];

interface AdaptiveQuality {
  dpr: number;
  antialias: Antialias;
  handleDecline: () => void;
  handleIncline: () => void;
}

/**
 * Start at the tier's resolution (never above the screen's own density,
 * capped at 2) and climb while frames stay smooth. When they do not, shed
 * multisampling first, then resolution. Once resolution has stepped down it
 * never climbs back past that level, so it cannot see-saw.
 */
function useAdaptiveQuality(): AdaptiveQuality {
  const [initial] = useState(() => {
    const ceiling = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
    return { ceiling, dpr: Math.min(BUDGET[experience.quality].dpr, ceiling) };
  });
  const [dpr, setDpr] = useState(initial.dpr);
  const [antialias, setAntialias] = useState<Antialias>(experience.quality === 'high' ? 'msaa' : 'smaa');
  const dprRef = useRef(initial.dpr);
  const capRef = useRef(initial.ceiling);
  const antialiasRef = useRef(antialias);

  const applyDpr = useCallback((next: number) => {
    if (next === dprRef.current) return;
    dprRef.current = next;
    setDpr(next);
  }, []);

  const handleDecline = useCallback(() => {
    // Multisampling is by far the costliest pass on integrated graphics: drop it first.
    if (antialiasRef.current === 'msaa') {
      antialiasRef.current = 'smaa';
      setAntialias('smaa');
      return;
    }
    const next = Math.max(Math.min(MIN_DPR, initial.ceiling), dprRef.current - DPR_STEP);
    capRef.current = next;
    applyDpr(next);
  }, [applyDpr, initial.ceiling]);

  const handleIncline = useCallback(() => {
    applyDpr(Math.min(capRef.current, dprRef.current + DPR_STEP));
  }, [applyDpr]);

  return { dpr, antialias, handleDecline, handleIncline };
}

interface ExperienceCanvasProps {
  onReady: () => void;
  /** Stops rendering while something opaque covers the scene. */
  paused: boolean;
}

/** The single, page-wide WebGL canvas behind every chapter. */
export default function ExperienceCanvas({ onReady, paused }: ExperienceCanvasProps) {
  useEffect(() => {
    const onMove = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return;
      experience.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      experience.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const { dpr, antialias, handleDecline, handleIncline } = useAdaptiveQuality();
  // Loading and shader compilation stutter: only judge speed once the scene is ready.
  const [ready, setReady] = useState(false);
  const handleReady = useCallback(() => {
    setReady(true);
    onReady();
  }, [onReady]);

  return (
    <Canvas
      shadows="percentage"
      frameloop={paused ? 'never' : 'always'}
      dpr={dpr}
      camera={{ fov: 40, near: 0.1, far: 900, position: [0, 0.35, 9.6] }}
      gl={{
        antialias: false,
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        outputColorSpace: SRGBColorSpace,
        stencil: false,
      }}
      onCreated={({ gl }) => {
        // The glass cards are frosted, so their see-through pass can't show its resolution.
        gl.transmissionResolutionScale = TRANSMISSION_SCALE;
      }}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
      aria-hidden="true"
    >
      <color attach="background" args={['#0d0816']} />
      <fogExp2 attach="fog" args={['#21102a', 0.036]} />
      {/* Slower devices shed multisampling, then resolution, rather than drop frames. */}
      {ready && !paused && (
        <PerformanceMonitor
          ms={MONITOR_WINDOW_MS}
          iterations={MONITOR_SAMPLES}
          bounds={monitorBounds}
          onDecline={handleDecline}
          onIncline={handleIncline}
        />
      )}
      <Suspense fallback={null}>
        <SceneManager onReady={handleReady} />
        <Effects antialias={antialias} />
      </Suspense>
    </Canvas>
  );
}
