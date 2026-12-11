'use client';

import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { experience } from '@/lib/store';

/**
 * Restrained post-processing: bloom only catches emissive highlights
 * (flames, keyhole, inner lights) thanks to a high luminance threshold.
 */
export function Effects() {
  const high = experience.quality === 'high';
  return (
    <EffectComposer multisampling={high ? 4 : 0}>
      <Bloom mipmapBlur intensity={high ? 0.85 : 0.65} luminanceThreshold={0.82} luminanceSmoothing={0.18} radius={0.72} />
      <Vignette offset={0.28} darkness={0.72} eskil={false} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
