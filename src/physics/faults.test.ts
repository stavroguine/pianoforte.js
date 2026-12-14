/**
 * Integration tests: the factory regulation meets the published targets, and the
 * regulation faults of PLAN §4 emerge from the physics (nothing is scripted).
 */
import { describe, expect, it } from 'vitest';
import { grandSpec } from '../actions/grand';
import { uprightSpec } from '../actions/upright';
import type { ActionSpec } from '../spec/types';
import { DT, type KeySim, type StrikeEvent } from './keySim';
import { createSettledKey, escapementGap, hammerGap, measureAction, touchWeights } from './measure';
import { factoryRegulation } from './model';
import { keySpeed } from '../input/testStrokes';

function withOffset(spec: ActionSpec, offsets: Record<string, number>): Record<string, number> {
  const f = factoryRegulation(spec);
  return { ...f, ...Object.fromEntries(Object.entries(offsets).map(([k, v]) => [k, (f[k] ?? 0) + v])) };
}

function strokeAndHold(sim: KeySim, velocity: number, seconds = 0.3): StrikeEvent[] {
  sim.stroke(keySpeed(velocity));
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step();
  return sim.drainEvents().filter((e): e is StrikeEvent => e.type === 'strike');
}

/** Press a pedal over 60 ms (as the simulation does), then let the action settle. */
function rampPedal(sim: KeySim, pedal: 'sustain' | 'soft'): void {
  const n = Math.round(0.06 / DT);
  for (let i = 1; i <= n; i++) {
    sim.dyn[pedal] = i / n;
    sim.step();
  }
  for (let i = 0; i < Math.round(0.25 / DT); i++) sim.step();
}

function target(spec: ActionSpec, id: string): { min: number; max: number } {
  const t = spec.targets.find((x) => x.id === id);
  if (!t) throw new Error(id);
  return t;
}

describe('grand action — factory regulation', () => {
  const m = measureAction(grandSpec, factoryRegulation(grandSpec));
  it.each(['keyDip', 'blow', 'letoff', 'drop', 'check', 'damperLift'] as const)('%s is inside its target range', (id) => {
    const t = target(grandSpec, id);
    expect(m[id]).toBeGreaterThanOrEqual(t.min);
    expect(m[id]).toBeLessThanOrEqual(t.max);
  });

  it('strikes at a realistic speed and contact time for a medium blow', () => {
    const [strike] = strokeAndHold(createSettledKey(grandSpec, factoryRegulation(grandSpec)), 70);
    expect(strike.blocked).toBe(false);
    expect(strike.velocity).toBeGreaterThan(2);
    expect(strike.velocity).toBeLessThan(6);
    expect(strike.contactTime * 1000).toBeGreaterThan(0.8);
    expect(strike.contactTime * 1000).toBeLessThan(5);
  });

  it('has a realistic touch weight (down ≈ 50 g, up > 15 g)', () => {
    const w = touchWeights(grandSpec, factoryRegulation(grandSpec), m.keyDip);
    expect(w.downweight).toBeGreaterThanOrEqual(target(grandSpec, 'downweight').min);
    expect(w.downweight).toBeLessThanOrEqual(target(grandSpec, 'downweight').max);
    expect(w.upweight).toBeGreaterThan(15);
  });

  it('hits harder for a faster key', () => {
    const reg = factoryRegulation(grandSpec);
    const soft = strokeAndHold(createSettledKey(grandSpec, reg), 30)[0];
    const loud = strokeAndHold(createSettledKey(grandSpec, reg), 120)[0];
    expect(loud.velocity).toBeGreaterThan(soft.velocity * 1.8);
  });
});

describe('grand action — faults emerge from the physics', () => {
  it('let-off button too high: the hammer blocks or strikes twice', () => {
    const reg = withOffset(grandSpec, { letoff: -1.5 });
    expect(measureAction(grandSpec, reg).letoff).toBe(0); // slow press: jammed against the string
    const strikes = strokeAndHold(createSettledKey(grandSpec, reg), 50);
    expect(strikes.some((s) => s.blocked) || strikes.length >= 2).toBe(true);
    // Correctly regulated: one clean strike at the same speed.
    expect(strokeAndHold(createSettledKey(grandSpec, factoryRegulation(grandSpec)), 50)).toHaveLength(1);
  });

  it('let-off button too low: a pianissimo never reaches the string', () => {
    const sim = createSettledKey(grandSpec, withOffset(grandSpec, { letoff: 3.5 }));
    expect(strokeAndHold(sim, 12)).toHaveLength(0);
  });

  it('capstan too high: the jack lifts the hammer off its rest (shorter blow)', () => {
    const sim = createSettledKey(grandSpec, withOffset(grandSpec, { capstan: 2 }));
    expect(hammerGap(sim) * 1000).toBeLessThan(44);
  });

  it('capstan too low: the front-weighted key sinks (shallow dip), then lost motion opens', () => {
    const low = measureAction(grandSpec, withOffset(grandSpec, { capstan: -2 }));
    expect(low.keyDip).toBeLessThan(target(grandSpec, 'keyDip').min);
    const lower = createSettledKey(grandSpec, withOffset(grandSpec, { capstan: -3.5 }));
    expect(escapementGap(lower) * 1000).toBeGreaterThan(0.2);
  });

  it('weak repetition spring: the hammer drops further after let-off', () => {
    const m = measureAction(grandSpec, withOffset(grandSpec, { repSpring: -80 }));
    expect(m.drop).toBeGreaterThan(target(grandSpec, 'drop').max);
  });

  it('backcheck bent away: the hammer is not checked at 15 mm', () => {
    const m = measureAction(grandSpec, withOffset(grandSpec, { backcheck: -7 }));
    expect(m.check).toBeGreaterThan(target(grandSpec, 'check').max);
  });

  it('sustain pedal lifts the damper off the string', () => {
    const sim = createSettledKey(grandSpec, factoryRegulation(grandSpec));
    rampPedal(sim, 'sustain');
    expect(sim.damperOn).toBe(false);
  });
});

describe('upright action', () => {
  const m = measureAction(uprightSpec, factoryRegulation(uprightSpec));
  it.each(['keyDip', 'blow', 'lostMotion', 'letoff', 'check', 'damperLift'] as const)('factory %s is inside its target range', (id) => {
    const t = target(uprightSpec, id);
    expect(m[id]).toBeGreaterThanOrEqual(t.min);
    expect(m[id]).toBeLessThanOrEqual(t.max);
  });

  it('rests with the hammer on its rail about 48 mm from the string', () => {
    const sim = createSettledKey(uprightSpec, factoryRegulation(uprightSpec));
    const t = target(uprightSpec, 'blow');
    expect(hammerGap(sim) * 1000).toBeGreaterThan(t.min);
    expect(hammerGap(sim) * 1000).toBeLessThan(t.max);
  });

  it('soft pedal brings the hammers closer and opens lost motion', () => {
    const sim = createSettledKey(uprightSpec, factoryRegulation(uprightSpec));
    const lost0 = escapementGap(sim);
    const blow0 = hammerGap(sim);
    rampPedal(sim, 'soft');
    expect(hammerGap(sim)).toBeLessThan(blow0 - 0.008);
    expect(escapementGap(sim)).toBeGreaterThan(lost0 + 0.0008);
  });

  it('strikes the string on a medium blow', () => {
    const strikes = strokeAndHold(createSettledKey(uprightSpec, factoryRegulation(uprightSpec)), 80);
    expect(strikes.length).toBeGreaterThan(0);
    expect(strikes[0].velocity).toBeGreaterThan(1.5);
  });
});
