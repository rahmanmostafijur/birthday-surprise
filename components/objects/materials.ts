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
      color: '#fbeee0', roughness: 0.55, sheen: 0.6, sheenColor: new Color('#ffe2c6'), sheenRoughness: 0.5,
    })),
  marble: () =>
    shared('marble', () => new MeshStandardMaterial({ color: '#d9c3b4', roughness: 0.42, metalness: 0.05 })),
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
      color: '#b3112e', roughness: 0.55, sheen: 0.8, sheenColor: new Color('#ff5a78'), sheenRoughness: 0.4,
      side: DoubleSide,
    })),
  pinkRose: () =>
    shared('pinkRose', () => new MeshPhysicalMaterial({
      color: '#f08aa0', roughness: 0.5, sheen: 0.8, sheenColor: new Color('#ffd0da'), side: DoubleSide,
    })),
  leaf: () =>
    shared('leaf', () => new MeshStandardMaterial({ color: '#1f3a1f', roughness: 0.6, side: DoubleSide })),
  wax: () =>
    shared('wax', () => new MeshPhysicalMaterial({
      color: '#fff3e2', roughness: 0.45, transmission: 0, sheen: 0.4, sheenColor: new Color('#ffd9a8'),
      emissive: new Color('#ff9f4a'), emissiveIntensity: 0.08,
    })),
  glow: () =>
    shared('glow', () => new MeshBasicMaterial({
      map: getGlowTexture(), color: '#ffcb83', transparent: true, depthWrite: false,
      blending: AdditiveBlending, toneMapped: false,
    })),
  darkGlass: () =>
    shared('darkGlass', () => new MeshPhysicalMaterial({
      color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18,
      clearcoat: 1, envMapIntensity: 1.5, depthWrite: false,
    })),
};
