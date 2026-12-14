/**
 * Audio engine: AudioWorklet synth → soundboard EQ → synthetic room → output.
 * AudioWorklet needs a secure context (HTTPS or localhost).
 */
import workletUrl from './synth.worklet.ts?worker&url';
import type { ActionSpec } from '../spec/types';
import { inharmonicity, noteFrequency } from '../actions/strings';
import type { NoteParams } from './stringModel';
import type { DamperEvent, StrikeEvent } from '../physics/keySim';

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && typeof AudioWorkletNode !== 'undefined';
}

function roomImpulse(ctx: AudioContext, seconds = 1.6): AudioBuffer {
  const len = Math.round(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const cutoff = 0.5 * Math.exp(-t * 2.2) + 0.05;
      lp += cutoff * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.exp(-t / 0.38);
    }
  }
  return buf;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private master: GainNode | null = null;

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Must be called from a user gesture. */
  async start(spec: ActionSpec): Promise<void> {
    if (!audioSupported()) throw new Error('AudioWorklet unavailable (secure context required)');
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      await ctx.audioWorklet.addModule(workletUrl);
      const node = new AudioWorkletNode(ctx, 'piano-synth', { numberOfOutputs: 1, outputChannelCount: [2] });
      const body = ctx.createBiquadFilter();
      body.type = 'peaking';
      body.frequency.value = 180;
      body.gain.value = 4;
      body.Q.value = 0.8;
      const presence = ctx.createBiquadFilter();
      presence.type = 'highshelf';
      presence.frequency.value = 4500;
      presence.gain.value = -5;
      const room = ctx.createConvolver();
      room.buffer = roomImpulse(ctx);
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      const master = ctx.createGain();
      master.gain.value = 0.5;
      const comp = ctx.createDynamicsCompressor();
      node.connect(body).connect(presence);
      presence.connect(master);
      presence.connect(room).connect(wet).connect(master);
      master.connect(comp).connect(ctx.destination);
      this.ctx = ctx;
      this.node = node;
      this.master = master;
    }
    await this.ctx.resume();
    this.configure(spec);
  }

  configure(spec: ActionSpec): void {
    const notes: Record<number, NoteParams> = {};
    for (const s of spec.strings) {
      notes[s.note] = { f0: noteFrequency(s.note), B: inharmonicity(s), strikeRatio: s.strikeRatio, unison: s.unison };
    }
    this.node?.port.postMessage({ type: 'config', notes });
  }

  strike(e: StrikeEvent): void {
    this.node?.port.postMessage({
      type: 'strike', note: e.note, velocity: e.velocity, contactTime: e.contactTime, strings: e.strings, hardness: e.hardness, blocked: e.blocked,
    });
  }

  damper(e: DamperEvent): void {
    this.node?.port.postMessage({ type: 'damper', note: e.note, on: e.onString });
  }

  setVolume(v: number): void {
    if (this.master) this.master.gain.value = v;
  }

  async stop(): Promise<void> {
    await this.ctx?.suspend();
  }
}
