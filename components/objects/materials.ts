/**
 * Shared materials. One instance each for the lifetime of the page so every
 * object in every chapter shares GPU programs and the same visual language.
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Material,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
} from 'three';
import { getGlowTexture } from '@/lib/textures';
import { getPaleMarbleTexture, getWaxGlowTexture } from '@/lib/surfaceTextures';

export const PALETTE = {
  plum: '#170D22',
  navy: '#11182E',
  darkRose: '#64243C',
  roseGold: '#C99078',
  gold: '#E8BB72',
  amber: '#FFCB83',
  blush: '#F4C7CD',
  cream: '#FFF0DF',
} as const;

const registry = new Map<string, Material>();

function shared<T extends Material>(key: string, build: () => T): T {
  let m = registry.get(key) as T | undefined;
  if (!m) {
    m = build();
    registry.set(key, m);
  }
  return m;
}

export const materials = {
  gold: () =>
    shared('gold', () => new MeshPhysicalMaterial({
      color: '#f2c27a', metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.15,
      emissive: new Color('#6b3a10'), emissiveIntensity: 0.15, envMapIntensity: 1.6,
    })),
  roseGold: () =>
    shared('roseGold', () => new MeshPhysicalMaterial({
      color: '#f0b294', metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08,
      emissive: new Color('#5a2414'), emissiveIntensity: 0.18, envMapIntensity: 1.8,
    })),
  cream: () =>
    shared('cream', () => new MeshPhysicalMaterial({
      color: '#f6e6d6', roughness: 0.5, sheen: 0.6, sheenColor: new Color('#ffe2c6'), sheenRoughness: 0.5,
    })),
  pearl: () =>
    shared('pearl', () => new MeshPhysicalMaterial({
      color: '#fff3e8', roughness: 0.16, clearcoat: 1, sheen: 0.8, sheenColor: new Color('#ffcfd8'),
    })),
  /** Lettering: paler than rose gold, so it stays readable against the night. */
  champagne: () =>
    shared('champagne', () => new MeshPhysicalMaterial({
      color: '#ffd9b4', metalness: 1, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12,
      emissive: new Color('#7a3a1c'), emissiveIntensity: 0.32, envMapIntensity: 1.9,
    })),
  marble: () =>
    shared('marble', () => new MeshStandardMaterial({
      map: getPaleMarbleTexture(), color: '#e6d6ca', roughness: 0.34, metalness: 0.02,
    })),
  velvet: () =>
    shared('velvet', () => new MeshPhysicalMaterial({
      color: '#5b1229', roughness: 0.85, sheen: 1, sheenRoughness: 0.35, sheenColor: new Color('#ff8fa8'),
      side: DoubleSide,
    })),
  giftVelvet: () =>
    shared('giftVelvet', () => new MeshPhysicalMaterial({
      color: '#a31d3c', roughness: 0.7, sheen: 1, sheenRoughness: 0.3, sheenColor: new Color('#ffb3c2'),
      clearcoat: 0.15,
    })),
  rosePetal: () =>
    shared('rosePetal', () => new MeshPhysicalMaterial({
      color: '#c4122f', roughness: 0.58, sheen: 0.7, sheenColor: new Color('#ff6a84'), sheenRoughness: 0.4,
      side: DoubleSide, vertexColors: true,
    })),
  pinkRose: () =>
    shared('pinkRose', () => new MeshPhysicalMaterial({
      color: '#f6b3bb', roughness: 0.58, sheen: 0.7, sheenColor: new Color('#ffe0e2'), sheenRoughness: 0.4,
      side: DoubleSide, vertexColors: true,
    })),
  leaf: () =>
    shared('leaf', () => new MeshStandardMaterial({ color: '#24402a', roughness: 0.48, side: DoubleSide })),
  wax: () =>
    shared('wax', () => new MeshPhysicalMaterial({
      color: '#fff3e2', roughness: 0.45, transmission: 0, sheen: 0.4, sheenColor: new Color('#ffd9a8'),
      emissiveMap: getWaxGlowTexture(), emissive: new Color('#ffffff'), emissiveIntensity: 0.6,
    })),
  glow: () =>
    shared('glow', () => new MeshBasicMaterial({
      map: getGlowTexture(), color: '#d98f4a', transparent: true, depthWrite: false,
      blending: AdditiveBlending, toneMapped: false,
    })),
  /** Candlelight pooled on whatever a candle stands on. */
  candlePool: () =>
    shared('candlePool', () => new MeshBasicMaterial({
      map: getGlowTexture(), color: '#a8561f', transparent: true, opacity: 0.6, depthWrite: false,
      blending: AdditiveBlending,
    })),
  mote: () =>
    shared('mote', () => new MeshBasicMaterial({ color: new Color('#ffcf8a').multiplyScalar(2.2), toneMapped: false })),
  wick: () => shared('wick', () => new MeshBasicMaterial({ color: '#1a0d06' })),
  darkGlass: () =>
    shared('darkGlass', () => new MeshPhysicalMaterial({
      color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18,
      clearcoat: 1, envMapIntensity: 1.5, depthWrite: false,
    })),
};
