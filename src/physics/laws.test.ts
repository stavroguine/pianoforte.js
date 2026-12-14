import { describe, expect, it } from 'vitest';
import { feltForce, feltParams, feltStiffness, frictionCoefficient } from './laws';
import { cholesky, cholSolve } from './linalg';

describe('felt laws', () => {
  // Hirschkorn contact 2 (key front on the front rail punching).
  const front = feltParams({ kind: 'poly3', a: 4.41e10, b: -1.02e7, c: 1.57e4, D: 1.219 });

  it('reproduces the Hirschkorn fit curve (≈50 N at 1 mm)', () => {
    expect(feltForce(front, 0.001, 0)).toBeCloseTo(44.1 - 10.2 + 15.7, 6);
  });

  it('is zero without penetration and never negative', () => {
    expect(feltForce(front, 0, 0)).toBe(0);
    expect(feltForce(front, -0.001, 0)).toBe(0);
    expect(feltForce(front, 0.0005, -10)).toBe(0);
  });

  it('is stiffer when loading than unloading (hysteresis)', () => {
    expect(feltForce(front, 0.0005, 0.1)).toBeGreaterThan(feltForce(front, 0.0005, -0.1));
  });

  it('keeps Masoudi unloading inside the loop', () => {
    // Masoudi contact 4: the unloading fit exceeds the loading fit at large compression.
    const p = feltParams({ kind: 'expHyst', load: [1.7e4, 1.56e4, -4.87e3], unload: [0.18e3, 4.32e4, 1.53e4], alpha: 2000 });
    for (const x of [5e-5, 1e-4, 2e-4]) {
      const load = feltForce(p, x, 0.01);
      const unload = feltForce(p, x, -0.01);
      expect(unload).toBeLessThanOrEqual(load + 1e-12);
      expect(unload).toBeGreaterThanOrEqual(0);
    }
  });

  it('scales with the voicing multiplier', () => {
    const p = { ...front, scale: 2 };
    expect(feltForce(p, 0.0005, 0)).toBeCloseTo(2 * feltForce(front, 0.0005, 0), 9);
    expect(feltStiffness(front, 0.0005)).toBeGreaterThan(0);
  });
});

describe('friction', () => {
  it('is odd, saturates at A and peaks near the static coefficient', () => {
    const law = { A: 0.434, B1: 1.78, B2: 1 };
    expect(frictionCoefficient(law, 1, 1e-3)).toBeCloseTo(0.434, 3);
    expect(frictionCoefficient(law, -1, 1e-3)).toBeCloseTo(-0.434, 3);
    expect(frictionCoefficient(law, 0.76e-3, 1e-3)).toBeGreaterThan(0.9);
  });
});

describe('linalg', () => {
  it('solves an SPD system by Cholesky', () => {
    const M = Float64Array.from([4, 1, 0.5, 1, 3, 0.2, 0.5, 0.2, 2]);
    const L = new Float64Array(9);
    expect(cholesky(M, 3, L)).toBe(true);
    const b = Float64Array.from([1, 2, 3]);
    const x = new Float64Array(3);
    cholSolve(L, 3, b, x);
    for (let i = 0; i < 3; i++) {
      const row = M[i * 3] * x[0] + M[i * 3 + 1] * x[1] + M[i * 3 + 2] * x[2];
      expect(row).toBeCloseTo(b[i], 10);
    }
  });

  it('rejects a non positive-definite matrix', () => {
    expect(cholesky(Float64Array.from([1, 2, 2, 1]), 2, new Float64Array(4))).toBe(false);
  });
});
