'use client';

import { Suspense, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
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

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, BUDGET[experience.quality].dpr]}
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
      <Suspense fallback={null}>
        <SceneManager onReady={onReady} />
        <Effects />
      </Suspense>
    </Canvas>
  );
}
