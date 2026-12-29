import { useEffect, type RefObject } from 'react';
import { experience } from '@/lib/store';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  heart: boolean;
  hue: number;
}

const HUES = ['255, 214, 150', '255, 190, 110', '244, 199, 205', '255, 240, 223'];
const SPRITE_PX = 48;
/** Speeds and lifetimes are expressed in 60 Hz frames, then scaled by real time. */
const FRAME_MS = 1000 / 60;
const MAX_STEP = 3;
const BURST_Y = 0.42;

function spawn(w: number, h: number, burst: boolean, originY = BURST_Y): Particle {
  const angle = Math.random() * Math.PI * 2;
  const speed = burst ? 2 + Math.random() * 7 : 0.2 + Math.random() * 0.6;
  return {
    x: burst ? w / 2 : Math.random() * w,
    y: burst ? h * originY : h + 10,
    vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 0.4,
    vy: burst ? Math.sin(angle) * speed : -speed - 0.4,
    life: 0,
    max: burst ? 70 + Math.random() * 60 : 260 + Math.random() * 200,
    size: burst ? 1 + Math.random() * 2.5 : 1 + Math.random() * 2,
    heart: Math.random() < (burst ? 0.15 : 0.25),
    hue: Math.floor(Math.random() * HUES.length),
  };
}

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s, y - s * 0.2, x - s, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y + s * 0.85, x, y + s * 1.05, x, y + s * 1.4);
  ctx.bezierCurveTo(x, y + s * 1.05, x + s, y + s * 0.85, x + s, y + s * 0.35);
  ctx.bezierCurveTo(x + s, y - s * 0.2, x, y, x, y + s * 0.3);
}

/** A glowing dot drawn once per colour; stamping it is far cheaper than a live blur. */
function glowSprite(hue: string): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_PX;
  sprite.height = SPRITE_PX;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  const r = SPRITE_PX / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${hue}, 1)`);
  g.addColorStop(0.16, `rgba(${hue}, 0.9)`);
  g.addColorStop(0.34, `rgba(${hue}, 0.28)`);
  g.addColorStop(1, `rgba(${hue}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  return sprite;
}

interface SparkleOptions {
  /** Sparkles thrown out at the start. */
  burst?: number;
  /** Sparkles kept in the air. */
  ambient?: number;
  /** Height of the burst, as a share of the screen. */
  originY?: number;
  /** Starts the rising sparkles all over the screen instead of below it. */
  scattered?: boolean;
}

/** Canvas of rising sparkles and hearts, with an initial burst. */
export function useSparkles(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  active: boolean,
  { burst = 220, ambient: full = 130, originY = BURST_Y, scattered = false }: SparkleOptions = {},
): void {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!active || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = (): void => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const reduced = experience.motion < 1;
    const sprites = HUES.map(glowSprite);
    const ambient = reduced ? Math.min(30, full) : full;
    let particles = Array.from({ length: reduced ? 0 : burst }, () => spawn(window.innerWidth, window.innerHeight, true, originY));
    let raf = 0;
    let last = performance.now();

    const draw = (p: Particle): void => {
      ctx.globalAlpha = Math.sin((p.life / p.max) * Math.PI) * 0.9;
      if (p.heart) {
        ctx.fillStyle = `rgb(${HUES[p.hue]})`;
        heartPath(ctx, p.x, p.y, p.size * 3);
        ctx.fill();
        return;
      }
      const d = p.size * 11;
      ctx.drawImage(sprites[p.hue], p.x - d / 2, p.y - d / 2, d, d);
    };

    const frame = (now: number): void => {
      const step = Math.min(MAX_STEP, Math.max(0, (now - last) / FRAME_MS));
      last = now;
      const drag = Math.pow(0.985, step);
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      particles = particles
        .map((p) => ({
          ...p,
          life: p.life + step,
          x: p.x + p.vx * step,
          y: p.y + p.vy * step,
          vx: p.vx * drag,
          vy: p.vy * drag - 0.01 * step,
        }))
        .filter((p) => p.life < p.max);
      if (particles.length < ambient && Math.random() < 0.6 * step) {
        const p = spawn(w, h, false);
        particles.push(scattered ? { ...p, y: Math.random() * h } : p);
      }
      particles.forEach(draw);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [canvasRef, active, burst, full, originY, scattered]);
}
