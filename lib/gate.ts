import type { Object3D } from 'three';

/**
 * The landing gate: the journey stays locked until the golden key is dragged
 * into the heart lock. The DOM layer (LockGate) turns pointer input into
 * events; the 3D key (LockKey) animates from the shared state below and
 * reports back when its insertion finishes.
 *
 * Like `experience`, the per-frame fields are a mutable singleton so they can
 * be written on every pointer move without re-rendering React. Only phase
 * changes notify subscribers.
 */

export type GatePhase = 'locked' | 'dragging' | 'returning' | 'inserting' | 'open';
export type GateEvent = 'grab' | 'drop' | 'returned' | 'auto' | 'inserted';

export interface GateState {
  phase: GatePhase;
  /** Pointer in normalised device coordinates (-1..1) while dragging. */
  pointer: { x: number; y: number };
  /** True while the dragged key is close enough to drop into the keyhole. */
  near: boolean;
  /** True while the key is hovered or focused. */
  hover: boolean;
  /** 0..1 progress of the insert-and-turn animation (written by the 3D key). */
  insert: number;
  /** The keyhole on screen (px) and the drop radius around it, updated every frame. */
  hole: { x: number; y: number; radius: number };
}

/** Scene objects the gate needs to find each other. */
export interface GateRefs {
  keyhole: Object3D | null;
  button: HTMLButtonElement | null;
}

const initialState = (): GateState => ({
  phase: 'locked',
  pointer: { x: 0, y: 0 },
  near: false,
  hover: false,
  insert: 0,
  hole: { x: 0, y: 0, radius: 0 },
});

export const gate: GateState = initialState();
export const gateRefs: GateRefs = { keyhole: null, button: null };

const listeners = new Set<() => void>();

/** Pure transition table: what an event does in each phase. */
export function nextPhase(phase: GatePhase, event: GateEvent, near: boolean): GatePhase {
  switch (event) {
    case 'grab':
      return phase === 'locked' || phase === 'returning' ? 'dragging' : phase;
    case 'drop':
      if (phase !== 'dragging') return phase;
      return near ? 'inserting' : 'returning';
    case 'returned':
      return phase === 'returning' ? 'locked' : phase;
    case 'auto':
      return phase === 'locked' || phase === 'returning' ? 'inserting' : phase;
    case 'inserted':
      return phase === 'inserting' ? 'open' : phase;
    default:
      return phase;
  }
}

export function dispatchGate(event: GateEvent): void {
  const next = nextPhase(gate.phase, event, gate.near);
  if (event === 'drop') gate.near = false;
  if (next === gate.phase) return;
  gate.phase = next;
  listeners.forEach((listener) => listener());
}

export const gateStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: (): GatePhase => gate.phase,
  getServer: (): GatePhase => 'locked',
};

/** Converts a pointer position in pixels to normalised device coordinates. */
export function toNdc(x: number, y: number, width: number, height: number): { x: number; y: number } {
  return { x: (x / width) * 2 - 1, y: 1 - (y / height) * 2 };
}

/**
 * True when a pointer released at (x, y) px is over the keyhole. Catches fast
 * flicks that let go before the key has caught up with the finger.
 */
export function isOverHole(x: number, y: number): boolean {
  const { hole } = gate;
  return hole.radius > 0 && Math.hypot(x - hole.x, y - hole.y) <= hole.radius;
}

/** Back to a locked gate (tests and remounts). */
export function resetGate(): void {
  Object.assign(gate, initialState());
  listeners.forEach((listener) => listener());
}
