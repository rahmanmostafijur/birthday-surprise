'use client';

import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Sharpen } from './Sharpen';
import type { Antialias } from '@/lib/renderQuality';
import { experience } from '@/lib/store';

const SHARPNESS = 0.14;

const BLOOM = { mipmapBlur: true, luminanceThreshold: 1, luminanceSmoothing: 0.25, radius: 0.5 } as const;

interface EffectsProps {
  antialias: Antialias;
}

/**
 * Restrained post-processing: bloom only catches emissive highlights
 * (flames, keyhole, inner lights) thanks to a high luminance threshold.
 */
export function Effects({ antialias }: EffectsProps) {
  const intensity = experience.quality === 'high' ? 0.4 : 0.32;
  if (antialias === 'msaa') {
    return (
      <EffectComposer key="msaa" multisampling={4}>
        <Bloom {...BLOOM} intensity={intensity} />
        <Vignette offset={0.25} darkness={0.55} eskil={false} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Sharpen strength={SHARPNESS} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer key="smaa" multisampling={0}>
      <Bloom {...BLOOM} intensity={intensity} />
      <Vignette offset={0.25} darkness={0.55} eskil={false} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
      <Sharpen strength={SHARPNESS} />
    </EffectComposer>
  );
}
