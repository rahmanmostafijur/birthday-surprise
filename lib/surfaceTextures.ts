/** Procedural stone, water and wax surfaces, generated once and cached. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { fbm, tileableNoise } from './noise';
import { cached, canvas } from './textures';

type Rgb = readonly [number, number, number];

interface MarbleSpec {
  base: Rgb;
  cloud: Rgb;
  vein: Rgb;
  /** How strongly the veins show, 0..1. */
  veinStrength: number;
  seed: number;
}

const MARBLE_PX = 512;
const NOISE_PERIOD = 4;
const VEIN_SHARPNESS = 22;

/** Polished stone: soft clouds crossed by fine, wandering veins. */
function paintMarble(ctx: CanvasRenderingContext2D, spec: MarbleSpec): void {
  const noise = tileableNoise(NOISE_PERIOD, spec.seed);
  const warp = tileableNoise(NOISE_PERIOD, spec.seed + 1);
  const img = ctx.createImageData(MARBLE_PX, MARBLE_PX);
  for (let y = 0; y < MARBLE_PX; y++) {
    for (let x = 0; x < MARBLE_PX; x++) {
      const u = (x / MARBLE_PX) * NOISE_PERIOD;
      const v = (y / MARBLE_PX) * NOISE_PERIOD;
      const w = fbm(warp, u, v, 4);
      const cloud = fbm(noise, u + w * 1.4, v + w * 1.1, 4);
      const ridge = 1 - Math.abs(cloud * 2 - 1);
      const vein = Math.pow(ridge, VEIN_SHARPNESS) * spec.veinStrength;
      const i = (y * MARBLE_PX + x) * 4;
      for (let c = 0; c < 3; c++) {
        const stone = spec.base[c] + (spec.cloud[c] - spec.base[c]) * w;
        img.data[i + c] = stone + (spec.vein[c] - stone) * vein;
      }
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function tiled(source: HTMLCanvasElement, repeat: number): Texture {
  const t = new CanvasTexture(source);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

/** Pale stone with grey-gold veins, for columns, railings and the cake's plinth. */
export function getPaleMarbleTexture(): Texture {
  return cached('paleMarble', () => {
    const [c, ctx] = canvas(MARBLE_PX);
    paintMarble(ctx, { base: [246, 236, 226], cloud: [214, 198, 190], vein: [150, 112, 92], veinStrength: 0.55, seed: 11 });
    const t = tiled(c, 1);
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}

/** Dark slabs with champagne veins and a hairline of brass between them. */
export function getFloorMarbleTexture(): Texture {
  return cached('floorMarble', () => {
    const [c, ctx] = canvas(MARBLE_PX);
    paintMarble(ctx, { base: [38, 32, 54], cloud: [74, 54, 78], vein: [214, 168, 124], veinStrength: 0.6, seed: 29 });
    ctx.strokeStyle = 'rgba(226, 178, 110, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(0, 0, MARBLE_PX, MARBLE_PX);
    const t = tiled(c, 1);
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}

/** Fine noise that bends reflections, so a mirror reads as still water. */
export function getRippleTexture(): Texture {
  return cached('ripple', () => {
    const size = 256;
    const cells = 64;
    const [c, ctx] = canvas(size);
    const noise = tileableNoise(cells, 47);
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const n = noise(((i % size) / size) * cells, (Math.floor(i / size) / size) * cells) * 255;
      img.data.set([n, n, n, 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    return tiled(c, 1);
  });
}

/** Light soaking down through wax from the flame: bright at the rim, gone by the foot. */
export function getWaxGlowTexture(): Texture {
  return cached('waxGlow', () => {
    const [c, ctx] = canvas(64);
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#ffd9a0');
    g.addColorStop(0.18, '#f0994a');
    g.addColorStop(0.55, '#5a2410');
    g.addColorStop(1, '#140604');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}
