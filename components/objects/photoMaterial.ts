import { Color, MeshBasicMaterial, SRGBColorSpace, type Texture } from 'three';

/** Crops a texture to `aspect` ("object-fit: cover"). */
export function coverTexture(texture: Texture, aspect: number): void {
  const img = texture.image as { width?: number; height?: number } | undefined;
  const own = (img?.width ?? 1) / (img?.height ?? 1);
  if (own > aspect) {
    texture.repeat.set(aspect / own, 1);
    texture.offset.set((1 - aspect / own) / 2, 0);
  } else {
    texture.repeat.set(1, own / aspect);
    texture.offset.set(0, (1 - own / aspect) / 2);
  }
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 16;
  texture.needsUpdate = true;
}

export interface PhotoMaterial {
  material: MeshBasicMaterial;
  /** 0: a faded sepia print; 1: the photograph in full colour. */
  reveal: { value: number };
}

/**
 * A photograph that develops: warm light sweeps across a faded print and
 * leaves the real colours behind. The mat's shadow falls along its edges.
 */
export function createPhotoMaterial(texture: Texture): PhotoMaterial {
  const reveal = { value: 0 };
  const material = new MeshBasicMaterial({ map: texture, color: new Color(1, 1, 1) });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReveal = reveal;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPrint;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPrint = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uReveal;\nvarying vec2 vPrint;')
      .replace('#include <map_fragment>', /* glsl */ `
        #include <map_fragment>
        float across = vPrint.x * 0.62 + (1.0 - vPrint.y) * 0.38;
        float front = uReveal * 1.36 - 0.18;
        float developed = smoothstep(front + 0.16, front - 0.16, across);
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        vec3 faded = mix(vec3(0.05, 0.028, 0.03), vec3(0.62, 0.45, 0.33), grey) * 0.85;
        diffuseColor.rgb = mix(faded, diffuseColor.rgb, developed);
        float ahead = (across - front) * 9.0;
        float sweep = exp(-ahead * ahead) * step(0.001, uReveal) * step(uReveal, 0.999);
        diffuseColor.rgb += vec3(1.0, 0.66, 0.34) * sweep * 0.55;
        float inset = smoothstep(0.0, 0.035, vPrint.x) * smoothstep(0.0, 0.022, 1.0 - vPrint.x)
          * smoothstep(0.0, 0.05, 1.0 - vPrint.y) * smoothstep(0.0, 0.018, vPrint.y);
        diffuseColor.rgb *= 0.5 + 0.5 * inset;
      `);
  };
  material.customProgramCacheKey = () => 'developing-photo';
  return { material, reveal };
}
