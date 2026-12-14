/**
 * AudioWorklet processor: bank of damped complex resonators (one per partial and
 * unison string), excited by strikes from the physics, damped by the dampers.
 */
import { DAMPED_SIGMA, strikePartials, type NoteParams } from './stringModel';

declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

type Msg =
  | { type: 'config'; notes: Record<number, NoteParams> }
  | { type: 'strike'; note: number; velocity: number; contactTime: number; strings: number; hardness: number; blocked: boolean }
  | { type: 'damper'; note: number; on: boolean };

const MAX = 160;

class Voice {
  re = new Float32Array(MAX);
  im = new Float32Array(MAX);
  cs = new Float32Array(MAX);
  sn = new Float32Array(MAX);
  sigma = new Float32Array(MAX);
  omega = new Float32Array(MAX);
  count = 0;
  damped = true;
  energy = 0;
  noise = 0;
  noiseGain = 0;

  setDecay(i: number): void {
    const s = this.sigma[i] + (this.damped ? DAMPED_SIGMA : 0);
    const r = Math.exp(-s / sampleRate);
    this.cs[i] = r * Math.cos(this.omega[i]);
    this.sn[i] = r * Math.sin(this.omega[i]);
  }

  setDamped(on: boolean): void {
    this.damped = on;
    for (let i = 0; i < this.count; i++) this.setDecay(i);
  }
}

class PianoSynth extends AudioWorkletProcessor {
  private params: Record<number, NoteParams> = {};
  private readonly voices = new Map<number, Voice>();

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<Msg>) => this.handle(e.data);
  }

  private voice(note: number): Voice {
    let v = this.voices.get(note);
    if (!v) {
      v = new Voice();
      this.voices.set(note, v);
    }
    return v;
  }

  private handle(m: Msg): void {
    if (m.type === 'config') this.params = m.notes;
    else if (m.type === 'damper') this.voice(m.note).setDamped(m.on);
    else this.strike(m);
  }

  private strike(m: Extract<Msg, { type: 'strike' }>): void {
    const p = this.params[m.note];
    if (!p) return;
    const v = this.voice(m.note);
    const tau = m.contactTime / Math.sqrt(Math.max(0.3, m.hardness));
    const parts = strikePartials(p, m.blocked ? m.velocity * 0.25 : m.velocity, tau, m.strings, sampleRate).flat();
    // Reuse existing resonators when the partial set matches (repeated notes), else rebuild.
    if (v.count !== Math.min(MAX, parts.length)) {
      v.count = Math.min(MAX, parts.length);
      for (let i = 0; i < v.count; i++) {
        v.re[i] = 0;
        v.im[i] = 0;
      }
    }
    for (let i = 0; i < v.count; i++) {
      const pt = parts[i];
      v.omega[i] = (2 * Math.PI * pt.freq) / sampleRate;
      v.sigma[i] = pt.sigma;
      v.setDecay(i);
      v.re[i] += pt.amp;
    }
    v.energy = 1;
    v.noiseGain = Math.min(0.25, 0.04 * m.velocity);
    v.noise = 0;
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0][0];
    if (!out) return true;
    out.fill(0);
    for (const [note, v] of this.voices) {
      if (v.energy <= 0) continue;
      let peak = 0;
      for (let k = 0; k < out.length; k++) {
        let sum = 0;
        for (let i = 0; i < v.count; i++) {
          const re = v.re[i];
          const im = v.im[i];
          v.re[i] = re * v.cs[i] - im * v.sn[i];
          v.im[i] = re * v.sn[i] + im * v.cs[i];
          sum += v.im[i];
        }
        if (v.noiseGain > 1e-4) {
          v.noise = v.noise * 0.82 + (Math.random() * 2 - 1) * 0.18;
          sum += v.noise * v.noiseGain;
          v.noiseGain *= 0.9965;
        }
        out[k] += sum;
        peak = Math.max(peak, Math.abs(sum));
      }
      if (peak < 2e-5) {
        v.energy = 0;
        this.voices.delete(note);
      }
    }
    for (let k = 0; k < out.length; k++) out[k] = Math.tanh(out[k] * 0.9);
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    return true;
  }
}

registerProcessor('piano-synth', PianoSynth);
