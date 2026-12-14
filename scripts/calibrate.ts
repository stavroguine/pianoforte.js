/**
 * Regulates a simulated action in the order a technician follows and prints the
 * factory values to store in the action's regulation file.
 *
 *   npm run calibrate -- grand|upright [--weights] [--only=param1,param2]
 */
import { grandSpec } from '../src/actions/grand';
import { uprightSpec } from '../src/actions/upright';
import type { ActionSpec, MeasureId } from '../src/spec/types';
import { factoryRegulation } from '../src/physics/model';
import { measureAction, touchWeights } from '../src/physics/measure';

interface Step {
  param: string;
  measure: MeasureId;
}

const SEQUENCES: Record<string, Step[]> = {
  grand: [
    { param: 'keyDip', measure: 'keyDip' },
    { param: 'capstan', measure: 'blow' },
    { param: 'letoff', measure: 'letoff' },
    { param: 'drop', measure: 'drop' },
    { param: 'backcheck', measure: 'check' },
    { param: 'damperTiming', measure: 'damperLift' },
  ],
  upright: [
    { param: 'keyLeads', measure: 'upweight' },
    { param: 'keyDip', measure: 'keyDip' },
    { param: 'hammerRail', measure: 'blow' },
    { param: 'capstan', measure: 'lostMotion' },
    { param: 'letoff', measure: 'letoff' },
    { param: 'backcheck', measure: 'check' },
    { param: 'damperSpoon', measure: 'damperLift' },
  ],
};

function targetOf(spec: ActionSpec, id: MeasureId): number {
  const t = spec.targets.find((x) => x.id === id);
  if (!t) throw new Error(`No target for ${id}`);
  return t.target;
}

function calibrateStep(spec: ActionSpec, reg: Record<string, number>, step: Step): void {
  const target = targetOf(spec, step.measure);
  const def = spec.regulation.find((r) => r.id === step.param);
  if (!def) throw new Error(`Unknown regulation ${step.param}`);
  const evalAt = (u: number): number => {
    reg[step.param] = u;
    const v =
      step.measure === 'downweight' || step.measure === 'upweight'
        ? touchWeights(spec, reg)[step.measure]
        : measureAction(spec, reg)[step.measure];
    return v === undefined || Number.isNaN(v) ? NaN : v - target;
  };
  // Scan the adjustment range for a sign change (skipping settings where the
  // measurement fails), then bisect: each screw acts monotonically.
  const N = 10;
  const xs = Array.from({ length: N + 1 }, (_, i) => def.min + ((def.max - def.min) * i) / N);
  const fs = xs.map(evalAt);
  // Several crossings can exist (e.g. the jack lifting the hammer): take the one
  // nearest the starting value, as a technician makes small adjustments.
  const start = reg[step.param] ?? def.factory;
  let k = -1;
  for (let i = 0; i < N; i++) {
    if (!(Number.isFinite(fs[i]) && Number.isFinite(fs[i + 1]) && fs[i] * fs[i + 1] <= 0)) continue;
    const mid = (xs[i] + xs[i + 1]) / 2;
    if (k < 0 || Math.abs(mid - start) < Math.abs((xs[k] + xs[k + 1]) / 2 - start)) k = i;
  }
  if (k < 0) {
    let best = 0;
    fs.forEach((f, i) => { if (Number.isFinite(f) && !(Math.abs(f) >= Math.abs(fs[best]))) best = i; });
    reg[step.param] = xs[best];
    console.log(`${step.param.padEnd(14)} cannot reach target; closest ${xs[best]} (errors ${fs.map((f) => f.toFixed(1)).join(' ')})`);
    return;
  }
  let lo = xs[k];
  let hi = xs[k + 1];
  let flo = fs[k];
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    const fm = evalAt(mid);
    if (Number.isNaN(fm) || fm * flo > 0) {
      lo = mid;
      flo = fm;
    } else hi = mid;
  }
  reg[step.param] = Math.round(((lo + hi) / 2) * 1000) / 1000;
  const err = evalAt(reg[step.param]);
  console.log(`${step.param.padEnd(14)} = ${reg[step.param].toFixed(3)}  (${step.measure} error ${err.toFixed(3)})`);
}

const which = process.argv[2] ?? 'grand';
const spec = which === 'upright' ? uprightSpec : grandSpec;
const reg = factoryRegulation(spec);
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice(7).split(',') : null;
for (const step of SEQUENCES[which]) if (!only || only.includes(step.param)) calibrateStep(spec, reg, step);
const final = measureAction(spec, reg);
console.log('measured', Object.fromEntries(Object.entries(final).map(([k, v]) => [k, Number(v.toFixed(2))])));
if (process.argv.includes('--weights')) console.log('touch weight (g)', touchWeights(spec, reg, final.keyDip));
console.log(JSON.stringify(reg));
