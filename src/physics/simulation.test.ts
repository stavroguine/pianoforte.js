import { describe, expect, it } from 'vitest';
import { grandSpec } from '../actions/grand';
import { uprightSpec } from '../actions/upright';
import { factoryRegulation } from './model';
import { DT } from './keySim';
import { NOTES, Recorder, Simulation, StepClock, isBlack, snapshotStride } from './simulation';

describe('Simulation', () => {
  const sim = new Simulation(grandSpec, factoryRegulation(grandSpec));

  it('holds one settled key per note, black keys included', () => {
    expect(sim.keys).toHaveLength(13);
    expect(NOTES.filter(isBlack)).toEqual([61, 63, 66, 68, 70]);
    expect(sim.live(64)?.hammerGap).toBeGreaterThan(46);
    expect(sim.live(99)).toBeNull();
  });

  it('plays a note and reports the strike, then the damper', () => {
    sim.key(64)!.stroke(0.4);
    const events = sim.advance(0.12);
    expect(events.some((e) => e.type === 'strike' && e.note === 64)).toBe(true);
    expect(events.some((e) => e.type === 'damper' && e.note === 64 && !e.onString)).toBe(true);
    sim.key(64)!.release();
    const after = sim.advance(0.4);
    expect(after.some((e) => e.type === 'damper' && e.onString)).toBe(true);
  });

  it('ramps pedals and wakes keys', () => {
    sim.setPedal('sustain', 1);
    sim.advance(0.03);
    expect(sim.sustain).toBeGreaterThan(0.3);
    expect(sim.sustain).toBeLessThan(1);
    sim.advance(0.1);
    expect(sim.sustain).toBe(1);
    sim.setPedal('sustain', 0);
    sim.advance(0.1);
    expect(sim.sustain).toBe(0);
  });

  it('is idle only when every key sleeps and the pedals are still, and can skip time then', () => {
    const fresh = new Simulation(grandSpec, factoryRegulation(grandSpec));
    expect(fresh.idle()).toBe(true);
    const t0 = fresh.t;
    fresh.skip(0.0105);
    expect(fresh.t - t0).toBeCloseTo(0.0105, 9);
    fresh.key(62)!.stroke(0.3);
    expect(fresh.idle()).toBe(false);
    fresh.key(62)!.release();
    for (let i = 0; i < 40 && !fresh.idle(); i++) fresh.advance(0.05);
    expect(fresh.idle()).toBe(true);
    fresh.setPedal('soft', 1);
    expect(fresh.idle()).toBe(false);
  });

  it('writes snapshots with the documented stride', () => {
    const stride = snapshotStride(grandSpec);
    const out = new Float32Array(stride * 13);
    sim.snapshot(out);
    expect(stride).toBe(grandSpec.bodies.length + 2);
    expect(out[0]).toBeCloseTo(sim.keys[0].dyn.q[0], 5);
  });

  it('applies regulation and hardness to every key', () => {
    sim.setRegulation({ ...factoryRegulation(grandSpec), voicing: 150 });
    sim.setHardness(1.5);
    expect(sim.keys.every((k) => k.hardness === 1.5)).toBe(true);
    expect(sim.keys[3].model.contacts.find((c) => c.id === 'strike')!.felt.scale).toBeCloseTo(1.5, 6);
  });
});

describe.each([['grand', grandSpec], ['upright', uprightSpec]] as const)('%s: black-key chord', (_id, spec) => {
  it('every black key bottoms on its punching, strikes once and returns', () => {
    const sim = new Simulation(spec, factoryRegulation(spec));
    const black = NOTES.filter(isBlack);
    for (const n of black) sim.key(n)!.stroke(0.5);
    const events = sim.advance(0.3);
    for (const n of black) {
      const k = sim.key(n)!;
      expect(events.filter((e) => e.type === 'strike' && e.note === n)).toHaveLength(1);
      expect(k.depth() * 1000).toBeGreaterThan(6);
      expect(k.depth() * 1000).toBeLessThan(12);
      expect(Math.abs(k.dyn.q[0])).toBeLessThan(0.1);
      k.release();
    }
    sim.advance(0.6);
    for (const n of black) expect(sim.key(n)!.depth() * 1000).toBeLessThan(0.5);
  });
});

describe.each([['grand', grandSpec, 0.6], ['upright', uprightSpec, 0.9]] as const)('%s: sleep after a click', (_id, spec, limit) => {
  it('falls asleep once the action is still, while the string still rings', () => {
    const sim = new Simulation(spec, factoryRegulation(spec), [64]);
    const k = sim.key(64)!;
    k.stroke(0.4);
    k.release();
    let t = 0;
    while (!k.asleep && t < 2) {
      sim.advanceSteps(50);
      t += 50 * DT;
    }
    // The parts are still after ~0.4 s (grand) or ~0.7 s (upright); the string model rang on to ~1 s.
    expect(t).toBeLessThan(limit);
    expect(k.depth() * 1000).toBeLessThan(0.1);
    expect(Math.max(...Array.from(k.dyn.qd, Math.abs))).toBeLessThan(2e-3);
  });
});

describe('StepClock', () => {
  it('turns wall time into whole steps without drifting', () => {
    const clock = new StepClock();
    let steps = 0;
    for (let i = 0; i < 1000; i++) steps += clock.steps(0.016);
    // 16 s of wall time is 800,000 steps of 20 µs, give or take the remainder still carried.
    expect(DT).toBe(2e-5);
    expect(Math.abs(steps - 800_000)).toBeLessThanOrEqual(1);
  });

  it('carries fractions of a step to the next call', () => {
    const clock = new StepClock();
    expect(clock.steps(DT * 0.6)).toBe(0);
    expect(clock.steps(DT * 0.6)).toBe(1);
    expect(clock.steps(DT * 12.5)).toBe(12);
    expect(clock.steps(DT * 12.5)).toBe(13);
    expect(clock.steps(0)).toBe(0);
  });
});

describe('Simulation steps', () => {
  it('advances and skips by whole steps', () => {
    const sim = new Simulation(grandSpec, factoryRegulation(grandSpec), [64]);
    const t0 = sim.t;
    sim.key(64)!.stroke(0.4);
    sim.advanceSteps(13);
    expect((sim.t - t0) / DT).toBeCloseTo(13, 9);
    sim.skipSteps(7);
    expect((sim.t - t0) / DT).toBeCloseTo(20, 9);
  });
});

describe('Recorder', () => {
  it('keeps the latest frames in order', () => {
    const r = new Recorder(2, 3, 0.1);
    const scratch = new Float32Array(2);
    for (let i = 0; i < 5; i++) r.record(i * 0.1, (o) => o.set([i, -i]), scratch);
    const { frames, times } = r.export();
    expect(Array.from(times).map((t) => Math.round(t * 10))).toEqual([2, 3, 4]);
    expect(Array.from(frames)).toEqual([2, -2, 3, -3, 4, -4]);
    r.record(0.45, (o) => o.set([9, 9]), scratch);
    expect(r.export().times).toHaveLength(3);
    r.clear();
    expect(r.export().times).toHaveLength(0);
  });

  it('records ready-made frames on the same interval', () => {
    const r = new Recorder(2, 3, 0.1);
    const frame = new Float32Array([7, 8]);
    for (let i = 0; i < 10; i++) r.recordFrame(i * 0.05, frame);
    const { frames, times } = r.export();
    expect(Array.from(times).map((t) => Math.round(t * 100))).toEqual([20, 30, 40]);
    expect(Array.from(frames)).toEqual([7, 8, 7, 8, 7, 8]);
  });
});
