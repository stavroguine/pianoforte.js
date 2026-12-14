import { describe, expect, it } from 'vitest';
import { TEST_STROKES, keySpeed } from './testStrokes';

describe('test strokes', () => {
  it('maps velocity to a monotonic key speed', () => {
    expect(keySpeed(1)).toBeGreaterThan(0.03);
    expect(keySpeed(127)).toBeCloseTo(1, 2);
    expect(keySpeed(100)).toBeGreaterThan(keySpeed(50));
    expect(keySpeed(500)).toBe(keySpeed(127));
  });

  it.each(TEST_STROKES.map((t) => t.id))('%s builds a program for the note', (id) => {
    const steps = TEST_STROKES.find((t) => t.id === id)!.build(64);
    expect(steps.length).toBeGreaterThan(1);
    expect(steps.every((s) => s.at >= 0)).toBe(true);
    expect(steps.some((s) => s.note === 64)).toBe(true);
  });

  it('trills with a neighbouring note, downwards at the top of the range', () => {
    const trill = TEST_STROKES.find((t) => t.id === 'trill')!;
    expect(new Set(trill.build(64).map((s) => s.note))).toEqual(new Set([64, 66]));
    expect(new Set(trill.build(72).map((s) => s.note))).toEqual(new Set([72, 70]));
  });
});
