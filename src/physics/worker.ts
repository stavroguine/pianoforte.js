/// <reference lib="webworker" />
/**
 * Physics worker. The same script serves two roles: the live simulation (driven
 * by messages, streams frames ~60 times per second while something moves) and
 * on-demand measurements. When every key is asleep, simulated time still runs
 * (so the workers' clocks and replay recordings stay aligned) but nothing is
 * computed, and no frame is sent until something changes.
 */
import { actionSpec } from '../actions/registry';
import type { ActionId } from '../spec/types';
import { measureAction, touchWeights } from './measure';
import type { SimEvent } from './keySim';
import type { FromWorker, KeyCommand, ProgramStep, ToWorker } from './protocol';
import { DT } from './keySim';
import { NOTES, Recorder, Simulation, StepClock, snapshotStride } from './simulation';

let notes: number[] = [...NOTES];

const FRAME_MS = 16;
const MAX_CHUNK = 0.05;
const RECORD_INTERVAL = 2.5e-4;
/** Steps advanced between two recorded frames (13 × 20 µs: at least the record interval). */
const CHUNK_STEPS = Math.ceil(RECORD_INTERVAL / DT);
const RECORD_SECONDS = 2;

let sim: Simulation | null = null;
let clock = new StepClock();
let recorder: Recorder | null = null;
let scratch = new Float32Array(0);
let timeScale = 1;
let paused = false;
let selected = 60;
let lastWall = 0;
let pendingStep = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let program: (ProgramStep & { t: number })[] = [];
/** Snapshot of the simulation while idle (recorded as is); null when something moves. */
let idleFrame: Float32Array | null = null;
/** The last frame sent shows the simulation idle; nothing new to send until it changes. */
let idleSent = false;
/** A message arrived since the last frame (it may change what a frame shows). */
let dirty = true;

function post(msg: FromWorker, transfer: Transferable[] = []): void {
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(msg, transfer);
}

function setup(action: ActionId, reg: Record<string, number>, which: number[]): void {
  const spec = actionSpec(action);
  notes = which;
  sim = new Simulation(spec, reg, notes);
  clock = new StepClock();
  const stride = snapshotStride(spec) * notes.length;
  scratch = new Float32Array(stride);
  idleFrame = null;
  recorder = new Recorder(stride, Math.round(RECORD_SECONDS / RECORD_INTERVAL), RECORD_INTERVAL);
  post({ type: 'ready', action, stride: snapshotStride(spec), notes: [...notes] });
  lastWall = performance.now();
  if (!timer) timer = setInterval(tick, FRAME_MS);
}

/**
 * Advance the simulation by `seconds` (in whole steps: the clock carries the rest to the next
 * tick); `active` tells whether anything was actually computed.
 */
function advance(s: Simulation, seconds: number): { events: SimEvent[]; active: boolean } {
  const events: SimEvent[] = [];
  let active = false;
  let left = clock.steps(seconds);
  while (left > 0) {
    const chunk = Math.min(CHUNK_STEPS, left);
    while (program.length && program[0].t <= s.t) {
      const step = program.shift()!;
      applyKey(step.note, step);
    }
    if (s.idle()) {
      s.skipSteps(chunk);
      if (!idleFrame) {
        idleFrame = new Float32Array(scratch.length);
        s.snapshot(idleFrame);
      }
      recorder?.recordFrame(s.t, idleFrame);
    } else {
      idleFrame = null;
      active = true;
      events.push(...s.advanceSteps(chunk));
      recorder?.record(s.t, (out) => s.snapshot(out), scratch);
    }
    left -= chunk;
  }
  return { events, active };
}

function tick(): void {
  if (!sim) return;
  const now = performance.now();
  const wall = (now - lastWall) / 1000;
  lastWall = now;
  let want = paused ? 0 : Math.min(wall * timeScale, MAX_CHUNK);
  want += pendingStep;
  pendingStep = 0;
  const t0 = performance.now();
  const { events, active } = want > 0 ? advance(sim, want) : { events: [], active: false };
  const cost = (performance.now() - t0) / 1000;
  // Nothing moved (idle, or paused) and the main thread already has this state: send nothing.
  const still = !active && events.length === 0 && (want === 0 || sim.idle());
  if (still && idleSent && !dirty) return;
  idleSent = still;
  dirty = false;
  const data = new Float32Array(snapshotStride(sim.spec) * notes.length);
  sim.snapshot(data);
  post(
    {
      type: 'frame', t: sim.t, notes, data, live: notes.includes(selected) ? sim.live(selected) : null, events,
      sustain: sim.sustain, soft: sim.soft, load: want > 0 ? cost / Math.max(wall, 1e-3) : 0,
    },
    [data.buffer],
  );
}

function applyKey(note: number, msg: KeyCommand): void {
  const k = sim?.key(note);
  if (!k) return;
  if (msg.cmd === 'stroke') k.stroke(msg.speed);
  else if (msg.cmd === 'release') k.release();
  else if (msg.cmd === 'drag') k.drag(msg.depth);
  else k.pushForce(msg.newtons);
}

function handle(msg: ToWorker): void {
  switch (msg.type) {
    case 'init':
      selected = msg.selected;
      setup(msg.action, msg.reg, msg.notes);
      break;
    case 'setAction':
      setup(msg.action, msg.reg, msg.notes);
      recorder?.clear();
      break;
    case 'setRegulation':
      sim?.setRegulation(msg.reg);
      break;
    case 'hardness':
      sim?.setHardness(msg.value);
      break;
    case 'key':
      applyKey(msg.note, msg);
      break;
    case 'program':
      if (sim) program = msg.steps.map((st) => ({ ...st, t: sim!.t + st.at })).sort((a, b) => a.t - b.t);
      break;
    case 'pedal':
      sim?.setPedal(msg.pedal, msg.value);
      break;
    case 'time':
      if (msg.scale !== undefined) timeScale = msg.scale;
      if (msg.paused !== undefined) paused = msg.paused;
      if (msg.stepMs) pendingStep += msg.stepMs / 1000;
      break;
    case 'select':
      selected = msg.note;
      break;
    case 'replay': {
      if (!recorder || !sim) return;
      const { frames, times } = recorder.export();
      post({ type: 'replay', frames, times, stride: snapshotStride(sim.spec) }, [frames.buffer, times.buffer]);
      break;
    }
    case 'measure': {
      const spec = actionSpec(msg.action);
      const result = measureAction(spec, msg.reg);
      if (msg.weights) Object.assign(result, touchWeights(spec, msg.reg, result.keyDip));
      post({ type: 'measured', id: msg.id, result });
      break;
    }
  }
}

self.onmessage = (e: MessageEvent<ToWorker>) => {
  dirty = true;
  idleFrame = null;
  try {
    handle(e.data);
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
