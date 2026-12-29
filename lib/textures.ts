/**
 * Procedural canvas textures. Generated once on the client and cached, so no
 * external image downloads are needed for the ornamental details.
 */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { heartPoint } from './geometry/heart';

const cache = new Map<string, Texture>();

export function cached(key: string, build: () => Texture): Texture {
  let t = cache.get(key);
  if (!t) {
    t = build();
    cache.set(key, t);
  }
  return t;
}

export function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  return [c, ctx];
}

/** Soft round glow, white centre to transparent edge. */
export function getGlowTexture(): Texture {
  return cached('glow', () => {
    const [c, ctx] = canvas(128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    // Eases out to nothing: a straight ramp shows its rim as a ring on dark scenes.
    for (let i = 0; i <= 10; i++) {
      const d = i / 10;
      g.addColorStop(d, `rgba(255,255,255,${(Math.pow(1 - d, 3) * (1 - d * d)).toFixed(3)})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}

/** Alpha map that dissolves a floor's far edge, so it melts into the horizon haze. */
export function getFloorFadeTexture(): Texture {
  return cached('floorFade', () => {
    const size = 512;
    const r = size / 2;
    const [c, ctx] = canvas(size);
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0.28, '#ffffff');
    g.addColorStop(0.5, '#a8a8a8');
    g.addColorStop(0.75, '#383838');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new CanvasTexture(c);
  });
}

/** Light spilling through a keyhole: near-white at the bow, amber at the edges. */
export function getKeyholeTexture(): Texture {
  return cached('keyhole', () => {
    const size = 128;
    const [c, ctx] = canvas(size);
    const g = ctx.createRadialGradient(size / 2, size * 0.32, 0, size / 2, size * 0.4, size * 0.62);
    g.addColorStop(0, '#fff6df');
    g.addColorStop(0.28, '#ffd48f');
    g.addColorStop(0.62, '#d9782c');
    g.addColorStop(1, '#6b250c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}

/** Map heart coordinates (≈ -1..1) to canvas pixels. */
const toPx = (v: number, size: number): number => ((v + 1) / 2) * size;

function strokeHeart(ctx: CanvasRenderingContext2D, size: number, scale: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 200; i++) {
    const p = heartPoint((i / 200) * Math.PI * 2, scale);
    const x = toPx(p.x, size);
    const y = size - toPx(p.y, size);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawCurl(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, r: number, flip: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip, 1);
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, 0);
  ctx.bezierCurveTo(-r * 0.8, -r * 1.2, r * 0.9, -r * 1.1, r * 0.8, -r * 0.1);
  ctx.bezierCurveTo(r * 0.7, r * 0.6, -r * 0.1, r * 0.6, -r * 0.05, 0);
  ctx.bezierCurveTo(0, -r * 0.35, r * 0.35, -r * 0.3, r * 0.3, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, 0);
  ctx.quadraticCurveTo(-r * 2.1, r * 0.8, -r * 2.8, r * 0.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * The dark inner panel of the heart lock with engraved gold filigree along
 * its border. UVs of the panel map heart space (-1..1) to this texture.
 */
export function getFiligreeTexture(): Texture {
  return cached('filigree', () => {
    const size = 1024;
    const [c, ctx] = canvas(size);

    const bg = ctx.createRadialGradient(size / 2, size * 0.48, 40, size / 2, size / 2, size * 0.55);
    bg.addColorStop(0, '#3a1a0d');
    bg.addColorStop(0.6, '#221009');
    bg.addColorStop(1, '#120604');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#e8bb72';
    ctx.shadowColor = 'rgba(255, 203, 131, 0.65)';
    ctx.shadowBlur = 10;
    ctx.lineCap = 'round';

    ctx.lineWidth = 7;
    strokeHeart(ctx, size, 0.95);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    strokeHeart(ctx, size, 0.885);
    ctx.stroke();

    // Beaded line between the two borders.
    ctx.fillStyle = '#e8bb72';
    for (let i = 0; i < 110; i++) {
      const p = heartPoint((i / 110) * Math.PI * 2, 0.918);
      ctx.beginPath();
      ctx.arc(toPx(p.x, size), size - toPx(p.y, size), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scrollwork curls just inside the border.
    ctx.lineWidth = 3;
    const curls = 34;
    for (let i = 0; i < curls; i++) {
      const t = (i / curls) * Math.PI * 2 + 0.05;
      const p = heartPoint(t, 0.81);
      const q = heartPoint(t + 0.01, 0.81);
      const angle = Math.atan2(-(q.y - p.y), q.x - p.x);
      drawCurl(ctx, toPx(p.x, size), size - toPx(p.y, size), angle, 15, i % 2 === 0 ? 1 : -1);
    }

    // Ornament crowning the keyhole and a small heart at the top dip.
    ctx.lineWidth = 2.5;
    const cx = size / 2;
    const cy = size * 0.64;
    for (const flip of [1, -1]) {
      drawCurl(ctx, cx + flip * 54, cy + 70, flip > 0 ? 0 : Math.PI, 22, flip);
    }

    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

/** Subtle cream paper grain for polaroid borders and the letter card. */
export function getPaperTexture(): Texture {
  return cached('paper', () => {
    const size = 256;
    const [c, ctx] = canvas(size);
    ctx.fillStyle = '#f6eadb';
    ctx.fillRect(0, 0, size, size);
    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 14;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n * 0.8;
    }
    ctx.putImageData(img, 0, 0);
    const t = new CanvasTexture(c);
    // Rounded boxes carry UVs beyond 0..1; clamping would smear the edge into streaks.
    t.wrapS = RepeatWrapping;
    t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}
