'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { SceneManager } from './SceneManager';
import { Effects } from './Effects';
import { BUDGET } from '@/lib/device';
import { experience } from '@/lib/store';

interface ExperienceCanvasProps {
  onReady: () => void;
}

/** The single, page-wide WebGL canvas behind every chapter. */
export default function ExperienceCanvas({ onReady }: ExperienceCanvasProps) {
  useEffect(() => {
    const onMove = (e: PointerEvent): void => {
      if (e.pointerType !== 'mouse') return;
      experience.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      experience.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // Start at the tier's resolution; climb towards the screen's own density
  // (capped at 2) while frames stay smooth, and step down when they do not.
  const [dpr, setDpr] = useState<number>(BUDGET[experience.quality].dpr);
  const [ceiling] = useState(() => Math.max(1, Math.min(2, window.devicePixelRatio || 1)));
  // Loading and shader compilation stutter: only judge speed once the scene is ready.
  const [ready, setReady] = useState(false);
  const handleReady = useCallback(() => {
    setReady(true);
    onReady();
  }, [onReady]);

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, dpr]}
      camera={{ fov: 40, near: 0.1, far: 900, position: [0, 0.35, 9.6] }}
      gl={{
        antialias: false,
        powerPreference: 'high-performance',
        toneMapping: ACESFilmicToneMapping,
        outputColorSpace: SRGBColorSpace,
        stencil: false,
      }}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%' }}
      aria-hidden="true"
    >
      <color attach="background" args={['#0d0816']} />
      <fogExp2 attach="fog" args={['#21102a', 0.036]} />
      {/* Slower devices step the resolution down rather than drop frames. */}
      {ready && (
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
          onIncline={() => setDpr((d) => Math.min(ceiling, d + 0.25))}
        />
      )}
      <Suspense fallback={null}>
        <SceneManager onReady={handleReady} />
        <Effects />
      </Suspense>
    </Canvas>
  );
}
