import { describe, expect, it } from 'vitest';
import { grandSpec } from '../actions/grand';
import { uprightSpec } from '../actions/upright';
import { buildModel, factoryRegulation } from './model';

const g = (reg: Record<string, number> = {}, black = false) =>
  buildModel(grandSpec, { ...factoryRegulation(grandSpec), ...reg }, { note: 60, black });

describe('buildModel regulation effects', () => {
  it('moves features, scales springs and friction, adds lead', () => {
    const base = g();
    const key = (m: ReturnType<typeof g>) => m.bodies[m.idx.key];
    const heavy = g({ keyLeads: 10 });
    expect(key(heavy).mass).toBeCloseTo(key(base).mass + 0.01, 6);
    expect(key(heavy).comX).toBeGreaterThan(key(base).comX);
    const spring = (m: ReturnType<typeof g>) => m.springs.find((s) => s.kind === 'torsion');
    const strong = g({ repSpring: 150 });
    expect((spring(strong) as { K: number }).K).toBeCloseTo((spring(base) as { K: number }).K * 1.5, 6);
    const tight = g({ hammerFriction: 300 });
    expect(tight.bodies[tight.idx.hammer].fA).toBeCloseTo(base.bodies[base.idx.hammer].fA * 3, 8);
    const button = (m: ReturnType<typeof g>) => m.contacts[m.idx.letoff].b.local[1];
    expect(button(g({ letoff: factoryRegulation(grandSpec).letoff + 1 }))).toBeCloseTo(button(base) - 0.001, 9);
  });

  it('shifts the finger point and front rail for black keys', () => {
    const white = g();
    const black = g({}, true);
    expect(black.finger.x).toBeCloseTo(white.finger.x - 0.05, 9);
    expect(black.black).toBe(true);
    expect(black.contacts[black.idx.frontRail].b.local[0]).toBeLessThan(white.contacts[white.idx.frontRail].b.local[0]);
  });

  it('lengthens the upright bridle strap', () => {
    const f = factoryRegulation(uprightSpec);
    const strap = (v: number) => buildModel(uprightSpec, { ...f, bridle: v }, { note: 60, black: false }).springs.find((s) => s.kind === 'strap') as { L0: number };
    expect(strap(5).L0).toBeCloseTo(strap(0).L0 + 0.005, 9);
  });

  it('derives the string waveguide and indexes the roles', () => {
    const m = g();
    expect(m.string.tauA).toBeGreaterThan(3e-4);
    expect(m.string.tauB).toBeGreaterThan(m.string.tauA);
    expect(m.idx.strike).toBeGreaterThanOrEqual(0);
    expect(m.idx.check.length).toBe(1);
    expect(m.softIsShift).toBe(true);
    expect(buildModel(uprightSpec, factoryRegulation(uprightSpec), { note: 60, black: false }).idx.check.length).toBe(3);
  });

  it('rejects unknown features', () => {
    const bad = { ...grandSpec, contacts: [{ ...grandSpec.contacts[0], a: { body: 'key', feature: 'nope' } }] };
    expect(() => buildModel(bad, {}, { note: 60, black: false })).toThrow(/Unknown feature/);
  });
});
