/**
 * Multi-key simulation (C4–C5): one KeySim per note, shared pedals, fixed-step
 * advance, snapshots for rendering, live measurements and a replay recorder.
 */
import type { ActionSpec } from '../spec/types';
import { DT, KeySim, type SimEvent } from './keySim';
import { buildModel, type RegulationValues } from './model';
import { contactGap, escapementGap, hammerGap } from './measure';

export const FIRST_NOTE = 60;
export const LAST_NOTE = 72;
export const NOTES: readonly number[] = Array.from({ length: LAST_NOTE - FIRST_NOTE + 1 }, (_, i) => FIRST_NOTE + i);

const BLACK = new Set([1, 3, 6, 8, 10]);
export function isBlack(note: number): boolean {
  return BLACK.has(((note % 12) + 12) % 12);
}

/** Pedal travel time (s) from rest to fully pressed. */
const PEDAL_TIME = 0.06;
/** Stride of a key in a snapshot: joint coordinates + string displacement + finger depth. */
export function snapshotStride(spec: ActionSpec): number {
  return spec.bodies.length + 2;
}

export interface LiveMeasures {
  note: number;
  keyDepth: number;
  hammerGap: number;
  toeGap: number;
  checkGap: number;
  damperGap: number;
  escapementGap: number;
  engaged: boolean;
  fingerForce: number;
}

export class Simulation {
  spec: ActionSpec;
  reg: RegulationValues;
  readonly keys: KeySim[];
  t = 0;
  sustain = 0;
  soft = 0;
  private sustainTarget = 0;
  private softTarget = 0;
  hardness = 1;

  readonly notes: readonly number[];

  /** `notes`: the subset of the keyboard this instance simulates (one worker each). */
  constructor(spec: ActionSpec, reg: RegulationValues, notes: readonly number[] = NOTES) {
    this.spec = spec;
    this.reg = reg;
    this.notes = notes;
    this.keys = Simulation.createKeys(spec, reg, notes);
  }

  private static createKeys(spec: ActionSpec, reg: RegulationValues, notes: readonly number[]): KeySim[] {
    const white = new KeySim(buildModel(spec, reg, { note: FIRST_NOTE, black: false }), FIRST_NOTE);
    white.settle(0.5);
    const black = new KeySim(buildModel(spec, reg, { note: FIRST_NOTE + 1, black: true }), FIRST_NOTE + 1);
    black.settle(0.5);
    return notes.map((note) => {
      const b = isBlack(note);
      const k = new KeySim(buildModel(spec, reg, { note, black: b }), note);
      k.copyState(b ? black : white);
      k.asleep = true;
      return k;
    });
  }

  key(note: number): KeySim | undefined {
    return this.keys.find((k) => k.note === note);
  }

  setRegulation(reg: RegulationValues): void {
    this.reg = reg;
    for (const k of this.keys) k.setModel(buildModel(this.spec, reg, { note: k.note, black: isBlack(k.note) }));
  }

  setHardness(h: number): void {
    this.hardness = h;
    for (const k of this.keys) k.hardness = h;
  }

  setPedal(pedal: 'sustain' | 'soft', value: number): void {
    const v = Math.max(0, Math.min(1, value));
    if (pedal === 'sustain') this.sustainTarget = v;
    else this.softTarget = v;
    for (const k of this.keys) k.wake();
  }

  private updatePedals(dt: number): boolean {
    const rate = dt / PEDAL_TIME;
    const move = (cur: number, target: number): number =>
      cur < target ? Math.min(target, cur + rate) : Math.max(target, cur - rate);
    const s = move(this.sustain, this.sustainTarget);
    const so = move(this.soft, this.softTarget);
    const changed = s !== this.sustain || so !== this.soft;
    this.sustain = s;
    this.soft = so;
    if (changed) {
      for (const k of this.keys) {
        k.dyn.sustain = s;
        k.dyn.soft = so;
        k.wake();
      }
    }
    return changed;
  }

  /** Nothing to compute: every key asleep and both pedals at their targets. */
  idle(): boolean {
    return this.sustain === this.sustainTarget && this.soft === this.softTarget && this.keys.every((k) => k.asleep);
  }

  /** Let `seconds` of simulated time pass without computing anything (meant for when idle). */
  skip(seconds: number): void {
    this.skipSteps(Math.round(seconds / DT));
  }

  skipSteps(steps: number): void {
    this.t += Math.max(0, steps) * DT;
  }

  /** Advance by `seconds` of simulated time (rounded to whole steps). Returns the events produced. */
  advance(seconds: number): SimEvent[] {
    return this.advanceSteps(Math.round(seconds / DT));
  }

  advanceSteps(steps: number): SimEvent[] {
    for (let i = 0; i < steps; i++) {
      this.updatePedals(DT);
      for (const k of this.keys) if (!k.asleep) k.step(DT);
      this.t += DT;
    }
    const events: SimEvent[] = [];
    for (const k of this.keys) {
      for (const e of k.drainEvents()) events.push({ ...e, t: this.t });
    }
    return events;
  }

  /** Write every key's state into `out`, in the order of `notes` (stride = snapshotStride). */
  snapshot(out: Float32Array): void {
    const stride = snapshotStride(this.spec);
    this.keys.forEach((k, i) => {
      const o = i * stride;
      const q = k.dyn.q;
      for (let j = 0; j < q.length; j++) out[o + j] = q[j];
      out[o + q.length] = k.dyn.s;
      if (k.asleep) k.dyn.kinematics();
      out[o + q.length + 1] = k.depth();
    });
  }

  live(note: number): LiveMeasures | null {
    const k = this.key(note);
    if (!k) return null;
    k.dyn.kinematics();
    const idx = k.model.idx;
    const checks = idx.check.map((i) => contactGap(k, i)).filter(Number.isFinite);
    const esc = idx.escapement[0];
    return {
      note,
      keyDepth: k.depth() * 1000,
      hammerGap: hammerGap(k) * 1000,
      toeGap: contactGap(k, idx.letoff) * 1000,
      checkGap: (checks.length ? Math.min(...checks) : NaN) * 1000,
      damperGap: contactGap(k, idx.damperContact) * 1000,
      escapementGap: escapementGap(k) * 1000,
      engaged: esc !== undefined && k.dyn.contactForce[esc] > 0.02,
      fingerForce: k.dyn.fingerForce,
    };
  }
}

/**
 * Turns wall-clock time into whole simulation steps, carrying the remainder to the next call,
 * so that simulated time follows the wall clock without drifting.
 */
export class StepClock {
  private carry = 0;

  steps(seconds: number): number {
    const exact = seconds / DT + this.carry;
    // The tolerance absorbs rounding in seconds / DT (e.g. 12.999999999999998).
    const n = Math.floor(exact + 1e-9);
    this.carry = Math.max(0, exact - n);
    return n;
  }
}

/** Fixed-capacity ring buffer of snapshots, sampled every `interval` seconds of sim time. */
export class Recorder {
  private readonly frames: Float32Array;
  private readonly times: Float64Array;
  private head = 0;
  private count = 0;
  private lastT = -Infinity;

  constructor(
    readonly stride: number,
    readonly capacity: number,
    readonly interval: number,
  ) {
    this.frames = new Float32Array(stride * capacity);
    this.times = new Float64Array(capacity);
  }

  record(t: number, write: (out: Float32Array) => void, scratch: Float32Array): void {
    if (t - this.lastT < this.interval * 0.999) return;
    this.lastT = t;
    write(scratch);
    this.frames.set(scratch.subarray(0, this.stride), this.head * this.stride);
    this.times[this.head] = t;
    this.head = (this.head + 1) % this.capacity;
    this.count = Math.min(this.capacity, this.count + 1);
  }

  /** Record a ready-made frame (exactly `stride` values), e.g. the unchanging frame of an idle simulation. */
  recordFrame(t: number, frame: Float32Array): void {
    if (t - this.lastT < this.interval * 0.999) return;
    this.lastT = t;
    this.frames.set(frame, this.head * this.stride);
    this.times[this.head] = t;
    this.head = (this.head + 1) % this.capacity;
    this.count = Math.min(this.capacity, this.count + 1);
  }

  /** Oldest-first copy of the recording. */
  export(): { frames: Float32Array; times: Float64Array } {
    const frames = new Float32Array(this.count * this.stride);
    const times = new Float64Array(this.count);
    const start = (this.head - this.count + this.capacity) % this.capacity;
    for (let i = 0; i < this.count; i++) {
      const src = (start + i) % this.capacity;
      frames.set(this.frames.subarray(src * this.stride, (src + 1) * this.stride), i * this.stride);
      times[i] = this.times[src];
    }
    return { frames, times };
  }

  clear(): void {
    this.count = 0;
    this.head = 0;
    this.lastT = -Infinity;
  }
}
