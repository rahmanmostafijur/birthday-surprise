/** Gold-foil line work and star sprites, drawn once to canvas and cached. */
import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';
import { heartPoint } from './geometry/heart';
import { cached, canvas, drawCurl } from './textures';

const FOIL_W = 1024;
/** Card proportions (see LoveNote). */
const FOIL_H = 632;

function foilCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const [c, ctx] = canvas(FOIL_W);
  c.height = FOIL_H;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FOIL_W, FOIL_H);
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineCap = 'round';
  return [c, ctx];
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const p = heartPoint((i / 80) * Math.PI * 2, size);
    if (i === 0) ctx.moveTo(x + p.x, y - p.y);
    else ctx.lineTo(x + p.x, y - p.y);
  }
  ctx.closePath();
}

/** Double rule whose corners are notched, like an engraved invitation. */
function rule(ctx: CanvasRenderingContext2D, inset: number, notch: number, width: number): void {
  const [l, t, r, b] = [inset, inset, FOIL_W - inset, FOIL_H - inset];
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(l + notch, t);
  ctx.lineTo(r - notch, t);
  ctx.arc(r, t, notch, Math.PI, Math.PI / 2, true);
  ctx.lineTo(r, b - notch);
  ctx.arc(r, b, notch, -Math.PI / 2, Math.PI, true);
  ctx.lineTo(l + notch, b);
  ctx.arc(l, b, notch, 0, -Math.PI / 2, true);
  ctx.lineTo(l, t + notch);
  ctx.arc(l, t, notch, Math.PI / 2, 0, true);
  ctx.closePath();
  ctx.stroke();
}

function corners(ctx: CanvasRenderingContext2D): void {
  ctx.lineWidth = 4;
  for (const sx of [1, -1]) {
    for (const sy of [1, -1]) {
      ctx.save();
      ctx.translate(FOIL_W / 2, FOIL_H / 2);
      ctx.scale(sx, sy);
      ctx.translate(-FOIL_W / 2, -FOIL_H / 2);
      drawCurl(ctx, 172, 98, 0, 24, -1);
      drawCurl(ctx, 98, 172, Math.PI / 2, 24, 1);
      heart(ctx, 100, 100, 13);
      ctx.fill();
      ctx.restore();
    }
  }
}

/** Alpha mask of the foil on a card's face. */
export function getCardFoilTexture(): Texture {
  return cached('cardFoil', () => {
    const [c, ctx] = foilCanvas();
    rule(ctx, 34, 40, 6);
    rule(ctx, 50, 40, 2);
    corners(ctx);
    const t = new CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  });
}

/** Alpha mask of the foil on a card's back: a heart in a wreath of scrollwork. */
export function getCardBackTexture(): Texture {
  return cached('cardBack', () => {
    const [c, ctx] = foilCanvas();
    rule(ctx, 34, 40, 6);
    rule(ctx, 50, 40, 2);
    const [x, y] = [FOIL_W / 2, FOIL_H / 2];
    ctx.lineWidth = 6;
    heart(ctx, x, y, 92);
    ctx.stroke();
    ctx.lineWidth = 2;
    heart(ctx, x, y, 76);
    ctx.stroke();
    ctx.lineWidth = 4;
    const curls = 16;
    for (let i = 0; i < curls; i++) {
      const a = (i / curls) * Math.PI * 2;
      drawCurl(ctx, x + Math.cos(a) * 172, y + Math.sin(a) * 172, a + Math.PI / 2, 20, i % 2 ? 1 : -1);
    }
    const t = new CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  });
}

/** A four-pointed glint, sharper than the round glow. */
export function getGlintTexture(): Texture {
  return cached('glint', () => {
    const size = 128;
    const [c, ctx] = canvas(size);
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const x = Math.abs(((i % size) + 0.5) / size - 0.5) * 2;
      const y = Math.abs((Math.floor(i / size) + 0.5) / size - 0.5) * 2;
      const fall = Math.max(0, 1 - Math.hypot(x, y));
      const spikes = Math.exp(-x * 42) * (1 - y) ** 2 + Math.exp(-y * 42) * (1 - x) ** 2;
      const v = Math.min(1, spikes * 0.9 + fall ** 7) * Math.min(1, fall * 6 + (1 - Math.max(x, y)) * 0.5);
      img.data.set([255, 255, 255, v * 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  });
}
