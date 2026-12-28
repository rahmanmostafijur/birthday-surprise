import { afterEach, describe, expect, test, vi } from 'vitest';
import { dispatchGate, gate, gateStore, isOverHole, nextPhase, resetGate, toNdc } from '@/lib/gate';

describe('landing key gate', () => {
  afterEach(() => resetGate());

  test('a grabbed key dropped on the lock starts inserting', () => {
    expect(nextPhase('locked', 'grab', false)).toBe('dragging');
    expect(nextPhase('dragging', 'drop', true)).toBe('inserting');
    expect(nextPhase('inserting', 'inserted', false)).toBe('open');
  });

  test('a key dropped away from the lock floats back and can be grabbed again', () => {
    expect(nextPhase('dragging', 'drop', false)).toBe('returning');
    expect(nextPhase('returning', 'grab', false)).toBe('dragging');
    expect(nextPhase('returning', 'returned', false)).toBe('locked');
  });

  test('the keyboard shortcut inserts the key without dragging', () => {
    expect(nextPhase('locked', 'auto', false)).toBe('inserting');
    expect(nextPhase('returning', 'auto', false)).toBe('inserting');
  });

  test('ignores events that do not apply to the current phase', () => {
    expect(nextPhase('locked', 'drop', true)).toBe('locked');
    expect(nextPhase('inserting', 'grab', false)).toBe('inserting');
    expect(nextPhase('open', 'grab', false)).toBe('open');
    expect(nextPhase('open', 'auto', false)).toBe('open');
  });

  test('dispatch uses the live "near the lock" flag and notifies subscribers once per change', () => {
    const listener = vi.fn();
    const unsubscribe = gateStore.subscribe(listener);
    dispatchGate('grab');
    gate.near = true;
    dispatchGate('drop');
    dispatchGate('drop');
    expect(gateStore.get()).toBe('inserting');
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  test('releasing the key clears the "near" flag', () => {
    dispatchGate('grab');
    gate.near = true;
    dispatchGate('drop');
    expect(gate.near).toBe(false);
  });

  test('a release over the keyhole counts even before the key catches up', () => {
    expect(isOverHole(100, 100)).toBe(false);
    gate.hole = { x: 100, y: 100, radius: 40 };
    expect(isOverHole(120, 130)).toBe(true);
    expect(isOverHole(150, 100)).toBe(false);
  });

  test('converts screen pixels to normalised device coordinates', () => {
    expect(toNdc(0, 0, 200, 100)).toEqual({ x: -1, y: 1 });
    expect(toNdc(100, 50, 200, 100)).toEqual({ x: 0, y: 0 });
    expect(toNdc(200, 100, 200, 100)).toEqual({ x: 1, y: -1 });
  });
});
