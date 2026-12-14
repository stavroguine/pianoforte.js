import { describe, expect, it } from 'vitest';
import { decayRate, partialFrequency, pulseSpectrum, strikePartials } from './stringModel';
import { grandStrings, inharmonicity, noteFrequency } from '../actions/strings';

describe('string data', () => {
  it('C4 matches Chaigne & Askenfelt (≈262 Hz at 670 N)', () => {
    const c4 = grandStrings[0];
    expect(c4.tension).toBeGreaterThan(640);
    expect(c4.tension).toBeLessThan(700);
    expect(inharmonicity(c4)).toBeGreaterThan(2e-4);
    expect(inharmonicity(c4)).toBeLessThan(6e-4);
    expect(noteFrequency(60)).toBeCloseTo(261.63, 1);
  });
});

describe('modal string model', () => {
  it('stretches partials (inharmonicity)', () => {
    expect(partialFrequency(10, 100, 4e-4)).toBeGreaterThan(1000);
    expect(partialFrequency(1, 100, 0)).toBe(100);
  });

  it('a shorter hammer contact gives a brighter spectrum', () => {
    expect(pulseSpectrum(3000, 0.001)).toBeGreaterThan(pulseSpectrum(3000, 0.004));
  });

  it('higher partials decay faster', () => {
    expect(decayRate(4000)).toBeGreaterThan(decayRate(260));
  });

  it('louder strikes give larger amplitudes; una corda excites the third string weakly', () => {
    const p = { f0: 261.6, B: 4e-4, strikeRatio: 0.12, unison: 3 };
    const sum = (parts: { amp: number }[][]) => parts.flat().reduce((s, x) => s + x.amp, 0);
    expect(sum(strikePartials(p, 5, 0.002, 3, 48000))).toBeGreaterThan(sum(strikePartials(p, 1, 0.003, 3, 48000)));
    const una = strikePartials(p, 3, 0.002, 2, 48000);
    expect(una[2][0].amp).toBeLessThan(una[0][0].amp * 0.2);
  });
});
