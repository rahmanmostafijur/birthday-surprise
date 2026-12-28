'use client';

import { Bloom, EffectComposer, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { experience } from '@/lib/store';

const BLOOM = { mipmapBlur: true, luminanceThreshold: 0.82, luminanceSmoothing: 0.18, radius: 0.72 } as const;

/**
 * Restrained post-processing: bloom only catches emissive highlights
 * (flames, keyhole, inner lights) thanks to a high luminance threshold.
 */
export function Effects() {
  if (experience.quality === 'high') {
    return (
      <EffectComposer multisampling={4}>
        <Bloom {...BLOOM} intensity={0.85} />
        <Vignette offset={0.28} darkness={0.72} eskil={false} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }
  // Phones and light devices skip multisampling: SMAA smooths the jagged edges instead.
  return (
    <EffectComposer multisampling={0}>
      <Bloom {...BLOOM} intensity={0.65} />
      <Vignette offset={0.28} darkness={0.72} eskil={false} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}
