/**
 * Regulation measurements, performed IN the simulation the way a technician does
 * on a real action: slow key descent (let-off, drop, damper timing), static
 * pressure (key dip), a medium blow (backcheck), weights on the key (touch weight).
 * All distances are returned in mm, weights in g, damper timing in % of key dip.
 */
import type { ActionSpec, MeasureId } from '../spec/types';
import { gap } from './geometry';
import { DT, KeySim } from './keySim';
import { buildModel, type RegulationValues } from './model';
import { GRAVITY } from './dynamics';

export type Measurements = Partial<Record<MeasureId, number>>;

export function createSettledKey(spec: ActionSpec, reg: RegulationValues, note = 60, black = false): KeySim {
  const sim = new KeySim(buildModel(spec, reg, { note, black }), note);
  sim.settle(0.5);
  return sim;
}

function run(sim: KeySim, seconds: number, each?: (sim: KeySim) => boolean | void): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    sim.step(DT);
    if (each && each(sim) === true) return;
  }
}

/** Signed gap of a contact (m), computed from the current state. */
export function contactGap(sim: KeySim, index: number): number {
  if (index < 0) return NaN;
  const c = sim.model.contacts[index];
  sim.dyn.kinematics();
  sim.dyn.sideWorld(c.a);
  sim.dyn.sideWorld(c.b);
  return gap(c.a.kind, c.a.world, c.b.kind, c.b.world);
}

export function hammerGap(sim: KeySim): number {
  return contactGap(sim, sim.model.idx.strike);
}

/** Gap of the primary jack-to-hammer contact (lost motion when positive). */
export function escapementGap(sim: KeySim): number {
  return contactGap(sim, sim.model.idx.escapement[0] ?? -1);
}

function escapementForce(sim: KeySim): number {
  const i = sim.model.idx.escapement[0];
  return i === undefined ? 0 : sim.dyn.contactForce[i];
}

/**
 * Key dip as a technician measures it with a dip block: key-front travel from rest
 * until the key touches the front rail punching (rest of the action ignored).
 */
export function geometricDip(sim: KeySim): number {
  const d = sim.dyn;
  const k = sim.model.idx.key;
  const rail = sim.model.idx.frontRail;
  const saved = Float64Array.from(d.q);
  const gapAt = (delta: number): number => {
    d.q.set(saved);
    d.q[k] = saved[k] - delta;
    return contactGap(sim, rail);
  };
  let lo = 0;
  let hi = 0.12;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (gapAt(mid) > 0) lo = mid;
    else hi = mid;
  }
  gapAt((lo + hi) / 2);
  const fp = sim.model.finger;
  const depth = sim.restFingerY - d.pointY(fp.body, fp.x, fp.y);
  d.q.set(saved);
  d.kinematics();
  return depth * 1000;
}

export interface PressResult {
  letoff: number;
  drop: number;
  damperLift: number;
  keyDip: number;
}

/**
 * Slow, quasi-static key descent, then a hold with ~500 g on the key.
 * Let-off = closest approach of the hammer to the string during the descent
 * (what a technician watches during a slow key descent); 0 means blocking.
 */
export function slowPress(sim: KeySim, dipMm: number, seconds = 0.8): PressResult {
  const dip0 = 0.0125;
  let minGap = Infinity;
  let escaped = false;
  let engaged = false;
  let damperDepth = NaN;
  const damperK = sim.model.idx.damperContact;
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    sim.drag((dip0 * i) / steps);
    sim.step(DT);
    const g = hammerGap(sim);
    if (g < minGap) minGap = g;
    if (!escaped) {
      const f = escapementForce(sim);
      if (f > 0.05) engaged = true;
      else if (engaged && sim.depth() > 0.003) escaped = true;
    }
    if (damperK >= 0 && Number.isNaN(damperDepth) && sim.dyn.contactForce[damperK] === 0 && sim.depth() > 0.001) {
      damperDepth = sim.depth();
    }
  }
  sim.pushForce(5);
  run(sim, 0.35);
  const drop = hammerGap(sim);
  return {
    letoff: Math.max(0, minGap) * 1000,
    drop: drop * 1000,
    keyDip: dipMm,
    damperLift: (damperDepth * 1000 / dipMm) * 100,
  };
}

/**
 * Medium blow, key held down: distance from the string at which the backcheck
 * stops the rebounding hammer (its lowest point after the strike).
 */
export function checkDistance(sim: KeySim, keySpeed = 0.35): number {
  sim.stroke(keySpeed);
  let struck = -1;
  let maxGap = -Infinity;
  run(sim, 0.4, (s) => {
    if (struck < 0) {
      if (s.strikeCount > 0) struck = s.t;
      return false;
    }
    maxGap = Math.max(maxGap, hammerGap(s));
    return s.t - struck > 0.03;
  });
  return struck < 0 ? NaN : maxGap * 1000;
}

function goesDown(spec: ActionSpec, reg: RegulationValues, newtons: number, dip: number): boolean {
  const sim = createSettledKey(spec, reg);
  sim.pushForce(newtons);
  let down = false;
  run(sim, 1.2, (s) => {
    if (s.depth() > 0.8 * dip) down = true;
    return down;
  });
  return down;
}

function comesUp(spec: ActionSpec, reg: RegulationValues, newtons: number, dip: number): boolean {
  const sim = createSettledKey(spec, reg);
  sim.pushForce(3);
  run(sim, 0.3);
  sim.pushForce(newtons);
  let up = false;
  run(sim, 1.2, (s) => {
    if (s.depth() < 0.2 * dip) up = true;
    return up;
  });
  return up;
}

function bisect(pred: (x: number) => boolean, lo: number, hi: number, iterations: number): number {
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    if (pred(mid)) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/** Touch weight (g): smallest weight that makes the key go down / largest it can lift. */
export function touchWeights(spec: ActionSpec, reg: RegulationValues, dipMm = 10): { downweight: number; upweight: number } {
  const dip = dipMm / 1000;
  const toGrams = (n: number): number => (n / GRAVITY) * 1000;
  const down = bisect((f) => goesDown(spec, reg, f, dip), 0, 1.5, 7);
  const up = bisect((f) => !comesUp(spec, reg, f, dip), 0, 1.0, 7);
  return { downweight: toGrams(down), upweight: toGrams(up) };
}

/** All quick measurements (no touch weight). */
export function measureAction(spec: ActionSpec, reg: RegulationValues): Measurements {
  const rest = createSettledKey(spec, reg);
  const blow = hammerGap(rest) * 1000;
  const lostMotion = escapementGap(rest) * 1000;
  const press = slowPress(createSettledKey(spec, reg), geometricDip(rest));
  const check = checkDistance(createSettledKey(spec, reg));
  return { blow, lostMotion, check, ...press };
}
