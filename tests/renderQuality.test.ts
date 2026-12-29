import { describe, expect, it } from 'vitest';
import { initialQuality, stepDown, stepUp } from '@/lib/renderQuality';

describe('render quality', () => {
  it('draws ordinary desktop screens above their own resolution with smooth edges', () => {
    expect(initialQuality('high', 1)).toMatchObject({ dpr: 1.25, antialias: 'msaa', minDpr: 1 });
  });

  it('draws phones at up to twice their layout size', () => {
    expect(initialQuality('low', 3)).toMatchObject({ dpr: 2, minDpr: 1.5 });
  });

  it('never goes below the screen resolution or drops smooth edges for a mild slowdown', () => {
    let q = initialQuality('high', 1);
    for (let i = 0; i < 10; i++) q = stepDown(q, 50);
    expect(q).toMatchObject({ dpr: 1, antialias: 'msaa' });
  });

  it('drops smooth edges when really struggling and restores them afterwards', () => {
    const struggling = stepDown(stepDown(initialQuality('high', 1), 20), 20);
    expect(struggling.antialias).toBe('smaa');
    expect(stepUp(struggling)).toMatchObject({ antialias: 'msaa', dpr: 1 });
  });

  it('stops retrying smooth edges on a device that keeps struggling', () => {
    let q = initialQuality('high', 1);
    for (let i = 0; i < 10; i++) q = stepUp(stepDown(stepDown(q, 20), 20));
    expect(q.antialias).toBe('smaa');
  });
});
