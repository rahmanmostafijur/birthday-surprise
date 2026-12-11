'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { birthdayConfig } from '@/config/birthday';
import { experience } from '@/lib/store';
import styles from './ui.module.css';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  heart: boolean;
  hue: string;
}

const HUES = ['255, 214, 150', '255, 190, 110', '244, 199, 205', '255, 240, 223'];

function spawn(w: number, h: number, burst: boolean): Particle {
  const angle = Math.random() * Math.PI * 2;
  const speed = burst ? 2 + Math.random() * 7 : 0.2 + Math.random() * 0.6;
  return {
    x: burst ? w / 2 : Math.random() * w,
    y: burst ? h * 0.42 : h + 10,
    vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 0.4,
    vy: burst ? Math.sin(angle) * speed : -speed - 0.4,
    life: 0,
    max: burst ? 70 + Math.random() * 60 : 260 + Math.random() * 200,
    size: burst ? 1 + Math.random() * 2.5 : 1 + Math.random() * 2,
    heart: Math.random() < (burst ? 0.15 : 0.25),
    hue: HUES[Math.floor(Math.random() * HUES.length)],
  };
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s, y - s * 0.2, x - s, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y + s * 0.85, x, y + s * 1.05, x, y + s * 1.4);
  ctx.bezierCurveTo(x, y + s * 1.05, x + s, y + s * 0.85, x + s, y + s * 0.35);
  ctx.bezierCurveTo(x + s, y - s * 0.2, x, y, x, y + s * 0.3);
  ctx.fill();
}

/** Canvas of rising sparkles and hearts, with an initial burst. */
function useSparkles(canvasRef: React.RefObject<HTMLCanvasElement | null>, active: boolean): void {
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
    const w = (): number => window.innerWidth;
    const h = (): number => window.innerHeight;
    const particles: Particle[] = Array.from({ length: reduced ? 40 : 220 }, () => spawn(w(), h(), true));
    const ambient = reduced ? 30 : 90;
    let raf = 0;

    const frame = (): void => {
      ctx.clearRect(0, 0, w(), h());
      ctx.globalCompositeOperation = 'lighter';
      if (particles.length < ambient + 40 && Math.random() < 0.6) particles.push(spawn(w(), h(), false));
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 - 0.01;
        const t = p.life / p.max;
        if (t >= 1) {
          particles.splice(i, 1);
          continue;
        }
        const alpha = Math.sin(t * Math.PI);
        ctx.fillStyle = `rgba(${p.hue}, ${alpha * 0.9})`;
        if (p.heart) {
          drawHeart(ctx, p.x, p.y, p.size * 3);
        } else {
          ctx.shadowBlur = 12;
          ctx.shadowColor = `rgba(${p.hue}, ${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [canvasRef, active]);
}

interface GiftRevealProps {
  open: boolean;
  onClose: () => void;
}

/** Full-screen birthday message revealed by the "Open your gift" button. */
export function GiftReveal({ open, onClose }: GiftRevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { gift, name } = birthdayConfig;

  useSparkles(canvas, open);

  useEffect(() => {
    if (!open || !root.current) return;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    close.current?.focus();

    const q = gsap.utils.selector(root.current);
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(root.current, { opacity: 0 }, { opacity: 1, duration: 0.6 })
      .fromTo(q('[data-burst]'), { scale: 0.1, opacity: 1 }, { scale: 3, opacity: 0, duration: 1.8, ease: 'power2.out' }, 0)
      .fromTo(q('[data-photo]'), { y: 80, rotate: -14, scale: 0.75, opacity: 0 }, { y: 0, rotate: -3, scale: 1, opacity: 1, duration: 1.3 }, 0.35)
      .fromTo(q('[data-line]'), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.18 }, 0.8);

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      tl.kill();
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div ref={root} className={styles.reveal} role="dialog" aria-modal="true" aria-labelledby="gift-title">
      <canvas ref={canvas} className={styles.revealCanvas} aria-hidden="true" />
      <div data-burst className={styles.revealBurst} aria-hidden="true" />
      <button ref={close} type="button" className={styles.revealClose} onClick={onClose}>
        <span aria-hidden="true">←</span> Back
      </button>
      <div className={styles.revealContent}>
        <figure data-photo className={styles.revealPhoto} style={{ margin: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gift.photo} alt={gift.photoAlt} />
          <figcaption>{name} ♥</figcaption>
        </figure>
        <h2 id="gift-title" data-line className={`${styles.revealTitle} ${styles.goldText}`}>{gift.title}</h2>
        <p data-line className={styles.revealMessage}>{gift.message}</p>
        <p data-line className={styles.revealSignoff}>{gift.signoff}</p>
      </div>
    </div>
  );
}
