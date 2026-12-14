import { describe, expect, it } from 'vitest';
import { CIRCLE, CONCAVE, HYBRID, LINE, collide, gap, kindOf, newContactOut, packShape, shapeToWorld } from './geometry';
import type { Shape } from '../spec/types';

function world(shape: Shape, ox = 0, oy = 0, phi = 0): Float64Array {
  const out = new Float64Array(5);
  shapeToWorld(kindOf(shape), packShape(shape), ox, oy, Math.cos(phi), Math.sin(phi), phi, out);
  return out;
}

describe('collide', () => {
  it('detects circle-circle penetration with the normal from A to B', () => {
    const a = world({ kind: 'circle', c: [0, 0], r: 0.01 });
    const b = world({ kind: 'circle', c: [0.019, 0], r: 0.01 });
    const out = newContactOut();
    expect(collide(CIRCLE, a, CIRCLE, b, out)).toBe(true);
    expect(out.pen).toBeCloseTo(0.001, 9);
    expect(out.nx).toBeCloseTo(1, 9);
    expect(out.ny).toBeCloseTo(0, 9);
  });

  it('returns false for separated circles', () => {
    const a = world({ kind: 'circle', c: [0, 0], r: 0.01 });
    const b = world({ kind: 'circle', c: [0.03, 0], r: 0.01 });
    expect(collide(CIRCLE, a, CIRCLE, b, newContactOut())).toBe(false);
  });

  it('handles a line with a circle in either order and respects the segment length', () => {
    const line = world({ kind: 'line', p: [0, 0], n: [0, 1], half: 0.01 });
    const circle = world({ kind: 'circle', c: [0.005, 0.004], r: 0.005 });
    const out = newContactOut();
    expect(collide(LINE, line, CIRCLE, circle, out)).toBe(true);
    expect(out.pen).toBeCloseTo(0.001, 9);
    expect(out.ny).toBeCloseTo(1, 9);
    expect(collide(CIRCLE, circle, LINE, line, out)).toBe(true);
    expect(out.ny).toBeCloseTo(-1, 9);
    const far = world({ kind: 'circle', c: [0.02, 0.004], r: 0.005 });
    expect(collide(LINE, line, CIRCLE, far, out)).toBe(false);
  });

  it('ignores penetrations deeper than the cut-off (body behind the surface)', () => {
    const line = world({ kind: 'line', p: [0, 0], n: [0, 1] });
    const deep = world({ kind: 'circle', c: [0, -0.02], r: 0.005 });
    expect(collide(LINE, line, CIRCLE, deep, newContactOut())).toBe(false);
  });

  it('uses the arc or the tangent lines of a hybrid surface', () => {
    // Quarter arc from 90° to 180° (top-left corner of a jack), radius 1 mm.
    const hybrid = world({ kind: 'hybrid', c: [0, 0], r: 0.001, a0: Math.PI / 2, a1: Math.PI });
    const out = newContactOut();
    const onArc = world({ kind: 'circle', c: [-0.002, 0.002], r: 0.002 });
    expect(collide(HYBRID, hybrid, CIRCLE, onArc, out)).toBe(true);
    expect(out.nx).toBeCloseTo(-Math.SQRT1_2, 6);
    // To the right of the arc: the top tangent line (normal +y) applies.
    const onTop = world({ kind: 'circle', c: [0.01, 0.0025], r: 0.002 });
    expect(collide(HYBRID, hybrid, CIRCLE, onTop, out)).toBe(true);
    expect(out.ny).toBeCloseTo(1, 6);
    expect(out.pen).toBeCloseTo(0.0005, 9);
  });

  it('keeps a circle inside a concave felt within its angular window', () => {
    const concave = world({ kind: 'concave', c: [0, 0], r: 0.05, a0: 1, a1: 2 });
    const out = newContactOut();
    const inside = world({ kind: 'circle', c: [0, 0.048], r: 0.003 });
    expect(collide(CONCAVE, concave, CIRCLE, inside, out)).toBe(true);
    expect(out.pen).toBeCloseTo(0.001, 9);
    expect(out.ny).toBeLessThan(0);
    const outsideWindow = world({ kind: 'circle', c: [0.048, 0], r: 0.003 });
    expect(collide(CONCAVE, concave, CIRCLE, outsideWindow, out)).toBe(false);
  });

  it('transforms shapes with the body frame', () => {
    const w = world({ kind: 'line', p: [0.01, 0], n: [0, 1] }, 1, 2, Math.PI / 2);
    expect(w[0]).toBeCloseTo(1, 9);
    expect(w[1]).toBeCloseTo(2.01, 9);
    expect(w[2]).toBeCloseTo(-1, 9);
  });
});

describe('gap', () => {
  it('measures signed distances between surfaces', () => {
    const a = world({ kind: 'circle', c: [0, 0], r: 0.01 });
    const b = world({ kind: 'circle', c: [0.05, 0], r: 0.01 });
    expect(gap(CIRCLE, a, CIRCLE, b)).toBeCloseTo(0.03, 9);
    const line = world({ kind: 'line', p: [0, 0.1], n: [0, -1] });
    expect(gap(CIRCLE, a, LINE, line)).toBeCloseTo(0.09, 9);
  });
});
