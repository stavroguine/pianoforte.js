import { describe, expect, it } from 'vitest';
import { actionSpec } from '../actions/registry';
import { ACTION_VISUALS } from '../actions/visuals';
import { PARTS } from '../content/parts';
import { factoryRegulation } from '../physics/model';
import type { ActionId } from '../spec/types';
import { boundsOf, coilPolyline, finishOf, framePart, partSketch, scaleBarLength, sketchShapes, type Box } from './partSketch';

const ACTIONS: ActionId[] = ['grand', 'upright'];

/** Parts the sidebar lists for an action: everything drawn, plus key tops and strings. */
function drawnParts(action: ActionId): string[] {
  const v = ACTION_VISUALS[action];
  const ids = new Set<string>(['keytop', 'string']);
  for (const prims of Object.values(v.bodies)) for (const p of prims) ids.add(p.part);
  for (const p of [...v.perNote, ...v.spanning]) ids.add(p.part);
  for (const l of v.links) ids.add(l.part);
  return [...ids].filter((id) => PARTS[action][id]);
}

const contains = (outer: Box, inner: Box): boolean =>
  outer.x0 <= inner.x0 + 1e-9 && outer.y0 <= inner.y0 + 1e-9 && outer.x1 >= inner.x1 - 1e-9 && outer.y1 >= inner.y1 - 1e-9;

describe('partSketch', () => {
  for (const action of ACTIONS) {
    const spec = actionSpec(action);
    const visual = ACTION_VISUALS[action];
    const reg = factoryRegulation(spec);

    it(`frames every listed part of the ${action} at the drawing's aspect`, () => {
      for (const part of drawnParts(action)) {
        const sketch = partSketch(spec, visual, reg, null, part);
        expect(sketch, part).not.toBeNull();
        const { view, shapes } = sketch!;
        const w = view.x1 - view.x0;
        expect(w / (view.y1 - view.y0)).toBeCloseTo(1.8, 6);
        expect(w).toBeGreaterThan(70 - 1e-9);
        if (part !== 'string') expect(contains(view, boundsOf(shapes.filter((s) => s.part === part))!), part).toBe(true);
      }
    });

    it(`frames the ${action} strings where the hammer and damper felts meet them`, () => {
      const shapes = sketchShapes(spec, visual, reg, null);
      const action = boundsOf(shapes.filter((s) => s.part !== 'string'))!;
      const view = framePart(shapes, 'string')!;
      const felts = boundsOf(shapes.filter((s) => s.mat === 'hammerFelt' || s.mat === 'damperFelt'))!;
      expect(contains(view, felts)).toBe(true);
      expect(view.x1 - view.x0).toBeLessThan(0.8 * (action.x1 - action.x0));
    });
  }

  it('returns null for a part with no geometry', () => {
    const spec = actionSpec('grand');
    expect(partSketch(spec, ACTION_VISUALS.grand, factoryRegulation(spec), null, 'noSuchPart')).toBeNull();
  });

  it('poses the bodies from the joint coordinates', () => {
    const spec = actionSpec('grand');
    const reg = factoryRegulation(spec);
    const q0 = spec.bodies.map((b) => b.angle0);
    /** The key cap's front corner (the white cap's second point: front, bottom). */
    const front = (q: number[] | null): readonly [number, number] => {
      const cap = sketchShapes(spec, ACTION_VISUALS.grand, reg, q).find((s) => s.part === 'keytop')!;
      return cap.kind === 'poly' ? cap.pts[1] : [NaN, NaN];
    };
    // Without a pose, the model's starting angles are used.
    expect(front(null)[1]).toBeCloseTo(front(q0)[1], 9);
    // Rotating the key 0.02 rad about its balance pin lowers its front by ~0.02 × 228 mm.
    const drop = front(q0)[1] - front([q0[0] - 0.02, ...q0.slice(1)])[1];
    expect(drop).toBeGreaterThan(4);
    expect(drop).toBeLessThan(5);
  });

  it('moves regulated parts with their regulation value', () => {
    const spec = actionSpec('grand');
    const reg = factoryRegulation(spec);
    const buttonTop = (r: Record<string, number>): number =>
      boundsOf(sketchShapes(spec, ACTION_VISUALS.grand, r, null).filter((s) => s.part === 'letoffButton'))!.y1;
    // The let-off button follows `letoff` downwards, 1 mm per mm.
    expect(buttonTop(reg) - buttonTop({ ...reg, letoff: reg.letoff + 1 })).toBeCloseTo(1, 6);
  });

  it('draws the black key cap when asked', () => {
    const spec = actionSpec('grand');
    const reg = factoryRegulation(spec);
    const cap = (black: boolean) => sketchShapes(spec, ACTION_VISUALS.grand, reg, null, black).find((s) => s.part === 'keytop')!;
    expect(cap(false).finish).toBe('wood');
    expect(cap(true).finish).toBe('metal');
  });

  it('classifies materials and draws coils as zig-zags', () => {
    expect(finishOf('hammerFelt')).toBe('soft');
    expect(finishOf('brass')).toBe('metal');
    expect(finishOf('hornbeam')).toBe('wood');
    const coil = coilPolyline([0, 0], [10, 0]);
    expect(coil[0]).toEqual([0, 0]);
    expect(coil[coil.length - 1]).toEqual([10, 0]);
    expect(Math.max(...coil.map((p) => Math.abs(p[1])))).toBeGreaterThan(1);
  });

  it('picks round scale-bar lengths near a quarter of the view', () => {
    expect(scaleBarLength(80)).toBe(20);
    expect(scaleBarLength(45)).toBe(10);
    expect(scaleBarLength(600)).toBe(100);
    expect(scaleBarLength(250)).toBe(50);
  });
});
