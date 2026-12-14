/** Worst-case cost: all 13 keys struck together (fortissimo chord) and held with the pedal. */
import { grandSpec } from '../src/actions/grand';
import { uprightSpec } from '../src/actions/upright';
import { factoryRegulation } from '../src/physics/model';
import { Simulation } from '../src/physics/simulation';

for (const spec of [grandSpec, uprightSpec]) {
  const sim = new Simulation(spec, factoryRegulation(spec));
  sim.advance(0.01);
  const one = performance.now();
  sim.key(64)!.stroke(0.5);
  sim.advance(0.1);
  const single = (performance.now() - one) / 0.1 / 1000;
  for (const k of sim.keys) k.stroke(1);
  const t0 = performance.now();
  sim.advance(0.1);
  const chord = (performance.now() - t0) / 0.1 / 1000;
  console.log(`${spec.id}: one key ${(single * 100).toFixed(0)}% of real time, 13-key chord ${(chord * 100).toFixed(0)}% of real time (CPU s per sim s)`);
}
