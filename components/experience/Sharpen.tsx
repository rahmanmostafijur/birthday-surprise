'use client';

import { useEffect, useMemo } from 'react';
import { Uniform } from 'three';
import { Effect, EffectAttribute } from 'postprocessing';

/*
 * Contrast-adaptive sharpening: crisps fine detail (hair, lace, lettering)
 * and eases off where contrast is already high, so edges get no halos. Works
 * on the finished picture, in roughly perceptual (square-root) brightness.
 */
const fragment = /* glsl */ `
  uniform float strength;

  vec3 tap(const in vec2 uv) { return sqrt(clamp(texture2D(inputBuffer, uv).rgb, 0.0, 1.0)); }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = sqrt(clamp(inputColor.rgb, 0.0, 1.0));
    vec3 n = tap(uv + vec2(0.0, texelSize.y));
    vec3 s = tap(uv - vec2(0.0, texelSize.y));
    vec3 e = tap(uv + vec2(texelSize.x, 0.0));
    vec3 w = tap(uv - vec2(texelSize.x, 0.0));
    vec3 lo = min(c, min(min(n, s), min(e, w)));
    vec3 hi = max(c, max(max(n, s), max(e, w)));
    vec3 room = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, vec3(0.001)), 0.0, 1.0));
    vec3 k = -room * strength;
    vec3 sharp = clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
    outputColor = vec4(sharp * sharp, inputColor.a);
  }
`;

class SharpenEffect extends Effect {
  constructor(strength: number) {
    super('SharpenEffect', fragment, {
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map([['strength', new Uniform(strength)]]),
    });
  }
}

/** `strength`: 0 (off) to 0.2 (strongest that stays free of artefacts). */
export function Sharpen({ strength }: { strength: number }) {
  const effect = useMemo(() => new SharpenEffect(strength), [strength]);
  useEffect(() => () => effect.dispose(), [effect]);
  return <primitive object={effect} dispose={null} />;
}
