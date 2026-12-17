/**
 * Main-thread side of the physics workers. The keyboard is split across several
 * live workers (notes dealt round-robin, so neighbouring notes run on different
 * cores); their frames are merged into one snapshot. A separate bench worker runs
 * the on-demand measurements: it is started when needed and stopped after a quiet spell.
 */
import type { ActionId } from '../spec/types';
import type { SimEvent } from './keySim';
import type { Measurements } from './measure';
import type { FramePayload, FromWorker, KeyCommand, ProgramStep, Regulation, ToWorker } from './protocol';
import { NOTES, type LiveMeasures } from './simulation';

export interface ReplayData {
  frames: Float32Array;
  times: Float64Array;
  stride: number;
}

/** The bench worker is stopped after this long without a measurement (ms). */
const BENCH_IDLE_MS = 20_000;

function workerCount(): number {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  return Math.max(1, Math.min(4, cores - 2));
}

export class PhysicsClient {
  private readonly live: Worker[] = [];
  private bench: Worker | null = null;
  private benchStop: ReturnType<typeof setTimeout> | null = null;
  private readonly owner = new Map<number, number>();
  private readonly notesOf: number[][];
  private nextId = 1;
  private readonly pending = new Map<number, (m: Measurements) => void>();
  private replayParts: (ReplayData | null)[] = [];
  private replayResolve: ((r: ReplayData) => void) | null = null;
  private stride = 0;
  private combined = new Float32Array(0);
  private readyCount = 0;
  private lastLive: LiveMeasures | null = null;
  private loads: number[] = [];
  onFrame: ((f: FramePayload) => void) | null = null;
  onReady: ((stride: number, notes: number[]) => void) | null = null;
  onError: ((message: string) => void) | null = null;

  constructor(count = workerCount()) {
    this.notesOf = Array.from({ length: count }, () => []);
    NOTES.forEach((n, i) => {
      this.owner.set(n, i % count);
      this.notesOf[i % count].push(n);
    });
    for (let w = 0; w < count; w++) {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<FromWorker>) => this.handle(e.data, w);
      this.live.push(worker);
    }
    this.loads = new Array(count).fill(0);
  }

  private benchWorker(): Worker {
    if (this.benchStop) clearTimeout(this.benchStop);
    this.benchStop = null;
    if (!this.bench) {
      this.bench = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.bench.onmessage = (e: MessageEvent<FromWorker>) => this.handle(e.data, -1);
    }
    return this.bench;
  }

  /** Stop the bench worker once no measurement has been asked for a while (it holds a whole heap). */
  private releaseBench(): void {
    if (this.pending.size || this.benchStop) return;
    this.benchStop = setTimeout(() => {
      this.bench?.terminate();
      this.bench = null;
      this.benchStop = null;
    }, BENCH_IDLE_MS);
  }

  private handle(msg: FromWorker, from: number): void {
    switch (msg.type) {
      case 'frame':
        this.mergeFrame(msg, from);
        break;
      case 'ready':
        this.stride = msg.stride;
        if (this.combined.length !== this.stride * NOTES.length) this.combined = new Float32Array(this.stride * NOTES.length);
        if (++this.readyCount === this.live.length) this.onReady?.(msg.stride, [...NOTES]);
        break;
      case 'replay':
        this.replayParts[from] = { frames: msg.frames, times: msg.times, stride: msg.stride };
        if (this.replayParts.every((p) => p !== null)) this.finishReplay();
        break;
      case 'measured':
        this.pending.get(msg.id)?.(msg.result);
        this.pending.delete(msg.id);
        this.releaseBench();
        break;
      case 'error':
        this.onError?.(msg.message);
        break;
    }
  }

  private mergeFrame(f: FramePayload, from: number): void {
    if (!this.stride || f.data.length !== f.notes.length * this.stride) return;
    f.notes.forEach((note, i) => {
      const g = NOTES.indexOf(note);
      this.combined.set(f.data.subarray(i * this.stride, (i + 1) * this.stride), g * this.stride);
    });
    if (f.live) this.lastLive = f.live;
    this.loads[from] = f.load;
    const events: SimEvent[] = f.events;
    this.onFrame?.({ ...f, notes: [...NOTES], data: this.combined, live: this.lastLive, events, load: Math.max(...this.loads) });
  }

  private broadcast(msg: ToWorker): void {
    for (const w of this.live) w.postMessage(msg);
  }

  private toOwner(note: number, msg: ToWorker): void {
    const w = this.owner.get(note);
    if (w !== undefined) this.live[w].postMessage(msg);
  }

  init(action: ActionId, reg: Regulation, selected: number): void {
    this.readyCount = 0;
    this.live.forEach((w, i) => w.postMessage({ type: 'init', action, reg, selected, notes: this.notesOf[i] } satisfies ToWorker));
  }

  setAction(action: ActionId, reg: Regulation): void {
    this.readyCount = 0;
    this.lastLive = null;
    this.live.forEach((w, i) => w.postMessage({ type: 'setAction', action, reg, notes: this.notesOf[i] } satisfies ToWorker));
  }

  setRegulation(reg: Regulation): void {
    this.broadcast({ type: 'setRegulation', reg });
  }

  setHardness(value: number): void {
    this.broadcast({ type: 'hardness', value });
  }

  key(note: number, cmd: KeyCommand): void {
    this.toOwner(note, { type: 'key', note, ...cmd });
  }

  /** Split a program by worker; every worker starts its part at the same moment. */
  program(steps: ProgramStep[]): void {
    this.live.forEach((w, i) => {
      const mine = steps.filter((s) => this.owner.get(s.note) === i);
      if (mine.length) w.postMessage({ type: 'program', steps: mine } satisfies ToWorker);
    });
  }

  pedal(pedal: 'sustain' | 'soft', value: number): void {
    this.broadcast({ type: 'pedal', pedal, value });
  }

  time(opts: { scale?: number; paused?: boolean; stepMs?: number }): void {
    this.broadcast({ type: 'time', ...opts });
  }

  select(note: number): void {
    this.lastLive = null;
    this.broadcast({ type: 'select', note });
  }

  /** Recordings of all workers, merged on the time base of the first one. */
  replay(): Promise<ReplayData> {
    return new Promise((resolve) => {
      this.replayResolve = resolve;
      this.replayParts = this.live.map(() => null);
      this.broadcast({ type: 'replay' });
    });
  }

  private finishReplay(): void {
    const parts = this.replayParts as ReplayData[];
    const base = parts[0];
    const stride = base.stride;
    const per = stride * NOTES.length;
    const frames = new Float32Array(base.times.length * per);
    parts.forEach((p, w) => {
      let j = 0;
      for (let i = 0; i < base.times.length; i++) {
        while (j + 1 < p.times.length && Math.abs(p.times[j + 1] - base.times[i]) <= Math.abs(p.times[j] - base.times[i])) j++;
        if (!p.times.length) break;
        this.notesOf[w].forEach((note, k) => {
          const g = NOTES.indexOf(note);
          frames.set(p.frames.subarray(j * stride * this.notesOf[w].length + k * stride, j * stride * this.notesOf[w].length + (k + 1) * stride), i * per + g * stride);
        });
      }
    });
    this.replayResolve?.({ frames, times: base.times, stride });
    this.replayResolve = null;
  }

  measure(action: ActionId, reg: Regulation, weights: boolean): Promise<Measurements> {
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.benchWorker().postMessage({ type: 'measure', id, action, reg, weights } satisfies ToWorker);
    });
  }
}
