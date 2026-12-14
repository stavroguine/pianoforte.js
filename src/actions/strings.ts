/**
 * String data for the simulated range C4–C5 (MIDI 60–72).
 *
 * C4 reference (grand): Chaigne & Askenfelt (1994), Table I — L = 0.62 m,
 * string mass 3.93 g (μ = 6.34 g/m), T = 670 N, strike ratio 0.12.
 * Other notes are DERIVED: equal temperament (A4 = 440 Hz), speaking length scaled
 * by 2^(-0.92/12) per semitone (typical tenor scaling, < 2 per octave), constant
 * gauge, tension from Mersenne's law T = μ (2 L f0)².
 * The upright C4 (Yamaha U1 class, 121 cm) is ESTIMATED: no published U1 scale.
 */
import type { Provenance, StringData } from '../spec/types';

const STEEL_DENSITY = 7850; // kg/m³
const SCALE_PER_SEMITONE = 2 ** (-0.92 / 12);

export function noteFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

interface Reference {
  length: number; // m, C4
  diameter: number; // m
  strikeRatio: number;
  unison: number;
  prov: Provenance;
}

function deriveStrings(ref: Reference, linearDensity?: number): StringData[] {
  const mu = linearDensity ?? STEEL_DENSITY * Math.PI * (ref.diameter / 2) ** 2;
  const out: StringData[] = [];
  for (let note = 60; note <= 72; note++) {
    const length = ref.length * SCALE_PER_SEMITONE ** (note - 60);
    const f0 = noteFrequency(note);
    out.push({
      note,
      length,
      diameter: ref.diameter,
      tension: mu * (2 * length * f0) ** 2,
      linearDensity: mu,
      strikeRatio: ref.strikeRatio,
      unison: ref.unison,
      prov: note === 60 ? ref.prov : { ...ref.prov, confidence: 'derived', note: 'scaled from C4' },
    });
  }
  return out;
}

export const grandStrings: readonly StringData[] = deriveStrings(
  {
    length: 0.62,
    diameter: 1.014e-3,
    strikeRatio: 0.12,
    unison: 3,
    prov: { source: 'chaigne1994', confidence: 'published', note: 'C4 string of a grand (Table I)' },
  },
  3.93e-3 / 0.62,
);

export const uprightStrings: readonly StringData[] = deriveStrings({
  length: 0.53,
  diameter: 1.05e-3,
  strikeRatio: 0.125,
  unison: 3,
  prov: { source: 'design', confidence: 'estimated', note: 'typical 120 cm upright tenor; no published U1 scale' },
});

/** Inharmonicity coefficient B = π³ E d⁴ / (64 T L²) for steel (E = 200 GPa). */
export function inharmonicity(s: StringData): number {
  const E = 2.0e11;
  return (Math.PI ** 3 * E * s.diameter ** 4) / (64 * s.tension * s.length ** 2);
}
