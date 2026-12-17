/**
 * Dev helper: what one key costs the physics, and a fingerprint of what it computes.
 *
 * Plays E4 like a mouse click on the on-screen keyboard (mezzo-forte stroke released at once)
 * every half second, on each action, and reports the time per simulation step of a moving
 * key, the share of one core needed to simulate that key in real time, and the computing time
 * per stroke (which falls when keys fall asleep sooner). The fingerprint
 * (a hash of every state and the strikes) must not change when the physics is only made
 * faster: run it before and after.
 *
 *   npx tsx scripts/physics-bench.ts            # STROKES=10, REPEAT=5 by default
 *
 * Fingerprints depend on the JavaScript engine (its Math.tanh, exp… can differ in the last
 * bit): compare runs on the same one. Timings: bundle it first for figures close to the app's
 * (`npx esbuild scripts/physics-bench.ts --bundle --platform=node --format=esm --outfile=…`).
 */
import { grandSpec } from '../src/actions/grand';
import { uprightSpec } from '../src/actions/upright';
import { keySpeed } from '../src/input/testStrokes';
import { DT } from '../src/physics/keySim';
import { factoryRegulation } from '../src/physics/model';
import { Simulation } from '../src/physics/simulation';
import type { ActionSpec } from '../src/spec/types';

const STROKES = Number(process.env.STROKES ?? 10);
const NOTE = 64;
/** Simulated time between frames, as the live worker records them. */
const CHUNK = 2.5e-4;

/** FNV-1a over the bytes of the given numbers (bit-exact fingerprint). */
class Hash {
  private h = 0x811c9dc5;
  private readonly f = new Float64Array(1);
  private readonly b = new Uint8Array(this.f.buffer);
  add(v: number): void {
    this.f[0] = v;
    for (const byte of this.b) this.h = Math.imul(this.h ^ byte, 0x01000193) >>> 0;
  }
  hex(): string {
    return this.h.toString(16).padStart(8, '0');
  }
}

function run(spec: ActionSpec, strokes: number): { ms: number; steps: number; hash: string; strikes: string[] } {
  const sim = new Simulation(spec, factoryRegulation(spec), [NOTE]);
  const key = sim.key(NOTE)!;
  const hash = new Hash();
  const strikes: string[] = [];
  let ms = 0;
  let steps = 0;
  for (let s = 0; s < strokes; s++) {
    key.stroke(keySpeed(80));
    key.release();
    for (let t = 0; t < 0.5; t += CHUNK) {
      const moving = !key.asleep;
      const t0 = performance.now();
      const events = sim.advance(CHUNK);
      ms += performance.now() - t0;
      if (moving) steps += Math.round(CHUNK / DT);
      for (const v of key.dyn.q) hash.add(v);
      hash.add(key.dyn.s);
      for (const e of events) {
        if (e.type !== 'strike') continue;
        strikes.push(`${e.velocity.toFixed(4)} m/s ${(e.contactTime * 1000).toFixed(3)} ms`);
        hash.add(e.velocity);
        hash.add(e.contactTime);
        hash.add(e.maxForce);
      }
    }
  }
  return { ms, steps, hash: hash.hex(), strikes };
}

const REPEAT = Number(process.env.REPEAT ?? 5);

for (const [name, spec] of [['grand', grandSpec], ['upright', uprightSpec]] as const) {
  run(spec, 2); // warm-up (JIT)
  const runs = Array.from({ length: REPEAT }, () => run(spec, STROKES));
  // Best and median of the runs: the best is the least disturbed by the rest of the machine.
  const us = runs.map((r) => (r.ms * 1000) / r.steps).sort((a, b) => a - b);
  const best = us[0];
  const median = us[Math.floor(us.length / 2)];
  const load = (best * (1 / DT)) / 1e4;
  const hashes = [...new Set(runs.map((r) => r.hash))];
  // Computing per stroke: what sleeping keys save shows here, not in the cost per step.
  const perStroke = Math.min(...runs.map((r) => r.ms)) / STROKES;
  console.log(`${name.padEnd(8)} ${best.toFixed(2)} µs/step (median ${median.toFixed(2)}) · one moving key in real time: ${load.toFixed(0)} % of a core · ${perStroke.toFixed(1)} ms of computing per stroke · fingerprint ${hashes.join(',')}`);
  console.log(`         strikes: ${[...new Set(runs[0].strikes)].join(' | ')}`);
}
