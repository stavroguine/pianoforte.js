/**
 * Modal model of a piano note (pure functions, shared by the worklet and tests).
 *  - partial frequencies of a stiff string: f_n = n f0 √(1 + B n²)
 *  - excitation: hammer force pulse (half-sine of the simulated contact time) at
 *    strike ratio β: amplitude ∝ sin(nπβ) · |cos(π f τ)| / |1 − (2 f τ)²|
 *  - frequency-dependent decay σ_n = b1 + b3 ω_n² (Chaigne & Askenfelt 1994 form)
 *  - unison strings slightly detuned and with different decays (beats, double decay)
 */

export interface NoteParams {
  f0: number;
  B: number;
  strikeRatio: number;
  unison: number;
}

export interface Partial {
  freq: number;
  amp: number;
  sigma: number;
}

export const B1 = 0.35;
export const B3 = 3e-9;
export const DAMPED_SIGMA = 22;
const DETUNE_CENTS = [-0.7, 0, 0.8];
const STRING_DECAY = [1.7, 1.0, 0.65];

export function partialFrequency(n: number, f0: number, B: number): number {
  return n * f0 * Math.sqrt(1 + B * n * n);
}

/** Spectrum of a half-sine force pulse of duration tau, normalised to 1 at f = 0. */
export function pulseSpectrum(f: number, tau: number): number {
  const x = 2 * f * tau;
  if (Math.abs(1 - x) < 1e-6) return Math.PI / 4;
  return Math.abs(Math.cos(Math.PI * f * tau) / (1 - x * x));
}

export function decayRate(freq: number): number {
  const w = 2 * Math.PI * freq;
  return B1 + B3 * w * w;
}

/**
 * Partials for one strike. `strings` may be fractional (una corda: 2 to 3 strings
 * struck); the unstruck string still sounds weakly by sympathy.
 */
export function strikePartials(p: NoteParams, velocity: number, contactTime: number, strings: number, sampleRate: number): Partial[][] {
  const out: Partial[][] = [];
  const level = Math.min(1.6, Math.pow(Math.max(0, velocity) / 5, 1.15));
  const tau = Math.min(0.006, Math.max(0.0007, contactTime));
  const nyquist = sampleRate * 0.45;
  for (let s = 0; s < p.unison; s++) {
    const struck = s < strings ? 1 : Math.max(0.08, strings - s);
    const f0 = p.f0 * Math.pow(2, DETUNE_CENTS[s % 3] / 1200);
    const list: Partial[] = [];
    for (let n = 1; n <= 48; n++) {
      const freq = partialFrequency(n, f0, p.B);
      if (freq > nyquist) break;
      const shape = Math.abs(Math.sin(n * Math.PI * p.strikeRatio));
      const amp = (level * struck * shape * pulseSpectrum(freq, tau)) / (n * 0.55 + 0.45) / p.unison;
      if (amp < 1e-5) continue;
      list.push({ freq, amp, sigma: decayRate(freq) * STRING_DECAY[s % 3] });
    }
    out.push(list);
  }
  return out;
}
