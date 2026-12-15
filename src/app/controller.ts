/** Application controller: user intents → store, physics workers and audio. */
import { actionSpec } from '../actions/registry';
import { AudioEngine, audioSupported } from '../audio/engine';
import { TEST_STROKES, keySpeed, type TestId } from '../input/testStrokes';
import type { PhysicsClient, ReplayData } from '../physics/client';
import { factoryRegulation } from '../physics/model';
import type { FramePayload } from '../physics/protocol';
import { snapshotStride } from '../physics/simulation';
import { SKETCH_NOTE } from '../drawing/partSketch';
import type { ActionId, ActionSpec } from '../spec/types';
import type { Store } from './store';

/** A plausibly worn action: compressed felts, hardened hammers, tight centres. */
const WORN: Readonly<Record<ActionId, Readonly<Record<string, number>>>> = {
  grand: { keyDip: 0.6, capstan: -0.5, letoff: -0.45, drop: 0.7, backcheck: -2.5, hammerFriction: 260, voicing: 165, repSpring: 70 },
  upright: { keyDip: 0.6, capstan: -0.9, letoff: -0.5, backcheck: -2.5, hammerFriction: 260, voicing: 165, bridle: 3 },
};

export class Controller {
  private replayData: ReplayData | null = null;
  private lastStrikeT = -1;
  private strikesSinceInput = 0;
  private measureTimer: ReturnType<typeof setTimeout> | null = null;
  private measureSeq = 0;
  /** Strikes since the current lesson step opened. */
  strikesSinceStep = 0;
  /** Latest snapshot of a key at rest, per action (joint coordinates, string, depth). */
  private readonly rest: Partial<Record<ActionId, Float32Array>> = {};

  constructor(
    readonly store: Store,
    readonly physics: PhysicsClient,
    readonly audio = new AudioEngine(),
  ) {
    store.set({ audio: audioSupported() ? 'off' : 'unavailable' });
  }

  spec(): ActionSpec {
    return actionSpec(this.store.get().action);
  }

  regulation(action: ActionId = this.store.get().action): Record<string, number> {
    return { ...factoryRegulation(actionSpec(action)), ...this.store.get().regulation[action] };
  }

  start(): void {
    const s = this.store.get();
    this.physics.onFrame = (f) => this.onFrame(f);
    this.physics.onReady = () => this.store.set({ ready: true });
    this.physics.init(s.action, this.regulation(), s.selectedNote);
  }

  setAction(action: ActionId): void {
    if (action === this.store.get().action) return;
    this.store.set({ action, ready: false, selectedPart: null, measured: {}, lastStrike: null, lesson: null });
    this.physics.setAction(action, this.regulation(action));
    if (this.audio.running) this.audio.configure(actionSpec(action));
  }

  private pushRegulation(next: Record<string, number>): void {
    const s = this.store.get();
    this.store.set({ regulation: { ...s.regulation, [s.action]: next }, measured: {} });
    this.physics.setRegulation(this.regulation());
    this.physics.setHardness((this.regulation().voicing ?? 100) / 100);
    this.scheduleMeasure();
  }

  /** Re-measure the action shortly after a regulation change (debounced). */
  scheduleMeasure(delay = 450): void {
    if (this.measureTimer) clearTimeout(this.measureTimer);
    this.measureTimer = setTimeout(() => void this.measure(false), delay);
  }

  markTaskStart(): void {
    this.strikesSinceStep = 0;
  }

  setRegulation(id: string, value: number): void {
    this.pushRegulation({ ...this.store.get().regulation[this.store.get().action], [id]: value });
  }

  resetRegulation(id?: string): void {
    if (!id) return this.pushRegulation({});
    const cur = { ...this.store.get().regulation[this.store.get().action] };
    delete cur[id];
    this.pushRegulation(cur);
  }

  applyWorn(): void {
    const spec = this.spec();
    const f = factoryRegulation(spec);
    const worn = WORN[spec.id];
    this.pushRegulation(Object.fromEntries(Object.entries(worn).map(([k, v]) => [k, (f[k] ?? 0) + (spec.regulation.find((r) => r.id === k)?.unit === '%' ? v - 100 : v)])));
  }

  play(note: number, velocity = this.store.get().velocity): void {
    this.strikesSinceInput = 0;
    this.physics.key(note, { cmd: 'stroke', speed: keySpeed(velocity) });
  }

  release(note: number): void {
    this.physics.key(note, { cmd: 'release' });
  }

  drag(note: number, depthMm: number): void {
    this.strikesSinceInput = 0;
    this.physics.key(note, { cmd: 'drag', depth: Math.max(0, depthMm) / 1000 });
  }

  runTest(id: TestId): void {
    const test = TEST_STROKES.find((t) => t.id === id);
    if (!test) return;
    this.strikesSinceInput = 0;
    this.physics.program(test.build(this.store.get().selectedNote));
  }

  setPedal(pedal: 'sustain' | 'soft', value: number): void {
    this.store.set(pedal === 'sustain' ? { sustain: value > 0.5 } : { soft: value > 0.5 });
    this.physics.pedal(pedal, value);
  }

  setTimeScale(scale: number): void {
    this.store.set({ timeScale: scale });
    this.physics.time({ scale });
  }

  togglePause(): void {
    const paused = !this.store.get().paused;
    this.store.set({ paused });
    this.physics.time({ paused });
  }

  stepOnce(ms = 0.5): void {
    this.physics.time({ stepMs: ms });
  }

  selectNote(note: number): void {
    this.store.set({ selectedNote: note });
    this.physics.select(note);
  }

  selectPart(part: string | null, note?: number): void {
    if (note !== undefined && note >= 0) this.selectNote(note);
    this.store.set({ selectedPart: part });
  }

  async measure(weights: boolean): Promise<void> {
    const seq = ++this.measureSeq;
    const action = this.store.get().action;
    this.store.set({ measuring: true });
    try {
      const m = await this.physics.measure(action, this.regulation(), weights);
      // Ignore results made obsolete by a newer regulation change.
      if (seq === this.measureSeq && action === this.store.get().action) this.store.set({ measured: { ...this.store.get().measured, ...m } });
    } finally {
      if (seq === this.measureSeq) this.store.set({ measuring: false });
    }
  }

  async enableAudio(): Promise<void> {
    if (!audioSupported()) return this.store.set({ audio: 'unavailable' });
    await this.audio.start(this.spec());
    this.store.set({ audio: 'on' });
  }

  async disableAudio(): Promise<void> {
    await this.audio.stop();
    this.store.set({ audio: 'off' });
  }

  private onFrame(f: FramePayload): void {
    let lastStrike = this.store.get().lastStrike;
    for (const e of f.events) {
      if (e.type === 'strike') {
        lastStrike = e;
        this.lastStrikeT = f.t;
        this.strikesSinceInput++;
        this.strikesSinceStep++;
        if (this.store.get().audio === 'on') this.audio.strike(e);
      } else if (this.store.get().audio === 'on') this.audio.damper(e);
    }
    this.store.set({ live: f.live, lastStrike, strikeCount: this.strikesSinceInput, load: f.load });
    if (this.store.get().ready) this.captureRest(f);
    this.frameListener?.(f);
  }

  /** Pose of a key at rest in the live simulation (null until one has been seen). */
  restPose(action: ActionId = this.store.get().action): Float32Array | null {
    return this.rest[action] ?? null;
  }

  private captureRest(f: FramePayload): void {
    const stride = snapshotStride(this.spec());
    const i = f.notes.indexOf(SKETCH_NOTE);
    const o = i * stride;
    if (i < 0 || f.data.length < o + stride) return;
    // All zeros: not simulated yet. Last value: key depth (m); at rest it stays below 0.1 mm.
    if (f.data[o] === 0 || Math.abs(f.data[o + stride - 1]) >= 1e-4) return;
    this.rest[this.store.get().action] = f.data.slice(o, o + stride);
  }

  frameListener: ((f: FramePayload) => void) | null = null;

  /** Fetch the recording around the last strike for slow-motion replay. */
  async fetchReplay(): Promise<ReplayData | null> {
    const data = await this.physics.replay();
    if (!data.times.length) return null;
    const end = data.times[data.times.length - 1];
    const center = this.lastStrikeT > 0 ? this.lastStrikeT : end - 0.2;
    const t0 = Math.max(data.times[0], center - 0.09);
    const t1 = Math.min(end, center + 0.16);
    const idx = [...data.times].map((t, i) => (t >= t0 && t <= t1 ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return null;
    const per = data.frames.length / data.times.length;
    const frames = data.frames.slice(idx[0] * per, (idx[idx.length - 1] + 1) * per);
    const times = data.times.slice(idx[0], idx[idx.length - 1] + 1);
    this.replayData = { frames, times, stride: data.stride };
    return this.replayData;
  }
}
