'use client';

import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { experience } from '@/lib/store';

const BLOOM = { mipmapBlur: true, luminanceThreshold: 0.82, luminanceSmoothing: 0.18, radius: 0.72 } as const;

/**
 * How jagged edges are smoothed. Multisampling looks best but is the costliest
 * pass on integrated graphics; SMAA is a cheap post-process fallback.
 */
export type Antialias = 'msaa' | 'smaa';

interface EffectsProps {
  antialias: Antialias;
}

/**
 * Restrained post-processing: bloom only catches emissive highlights
 * (flames, keyhole, inner lights) thanks to a high luminance threshold.
 */
export function Effects({ antialias }: EffectsProps) {
  const intensity = experience.quality === 'high' ? 0.85 : 0.65;
  if (antialias === 'msaa') {
    return (
      <EffectComposer key="msaa" multisampling={4}>
        <Bloom {...BLOOM} intensity={intensity} />
        <Vignette offset={0.28} darkness={0.72} eskil={false} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer key="smaa" multisampling={0}>
      <Bloom {...BLOOM} intensity={intensity} />
      <Vignette offset={0.28} darkness={0.72} eskil={false} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}
