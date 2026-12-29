'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor, type PerformanceMonitorApi } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { SceneManager } from './SceneManager';
import { Effects } from './Effects';
import { initialQuality, stepDown, stepUp, type Antialias } from '@/lib/renderQuality';
import { experience } from '@/lib/store';

/** Resolution of what is seen through glass, relative to the scene. */
const TRANSMISSION_SCALE = { high: 1, low: 0.6 } as const;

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
  handleDecline: (monitor: PerformanceMonitorApi) => void;
  handleIncline: () => void;
}

/** Follows the measured frame rate; the rules live in lib/renderQuality. */
function useAdaptiveQuality(): AdaptiveQuality {
  const [quality, setQuality] = useState(() => initialQuality(experience.quality, window.devicePixelRatio));
  const handleDecline = useCallback((monitor: PerformanceMonitorApi) => setQuality((q) => stepDown(q, monitor.fps)), []);
  const handleIncline = useCallback(() => setQuality(stepUp), []);
  return { dpr: quality.dpr, antialias: quality.antialias, handleDecline, handleIncline };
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
      // Drawing before every shader is ready would force them to finish one by
      // one on the main thread, freezing the loader, instead of in parallel.
      frameloop={ready && !paused ? 'always' : 'never'}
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
        gl.transmissionResolutionScale = TRANSMISSION_SCALE[experience.quality];
      }}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
      aria-hidden="true"
    >
      <color attach="background" args={['#080a18']} />
      <fogExp2 attach="fog" args={['#1a1430', 0.03]} />
      {/* Slower devices shed extra resolution, then multisampling, rather than drop frames. */}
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
