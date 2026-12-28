import type { Object3D } from 'three';
import type { KeyId } from './keys';

/**
 * Live links between the hidden 3D keys and their DOM hotspots. The 3D key
 * registers its object; the DOM layer registers an invisible button that the
 * KeyProjector pins over the key every frame (bigger touch target, keyboard
 * focus, and no accidental hits on keys in other, hidden chapters).
 */
export const keyAnchors = new Map<KeyId, Object3D>();
export const keyButtons = new Map<KeyId, HTMLButtonElement>();
