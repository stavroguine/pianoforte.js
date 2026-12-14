/**
 * Force laws.
 *  - Hirschkorn (2004) Eq. 2.4–2.5: f = (a x³ + b x² + c x)(1 + D ẋ)
 *  - Masoudi (2012) Eq. 4.21–4.22: F(x) = a x e^{b x} + c x, loading/unloading
 *    fits blended with tanh(α ẋ) on unloading.
 *  - Smoothed Coulomb friction, Hirschkorn Eq. 2.10 / 2.12.
 * x: penetration (m), xd: penetration rate (m/s, > 0 when loading).
 */
import type { FeltLaw, FrictionLaw } from '../spec/types';

export const KIND_POLY3 = 0;
export const KIND_EXP = 1;

/** Flat, fast representation of a felt law. */
export interface FeltParams {
  kind: number;
  a: number;
  b: number;
  c: number;
  D: number;
  ua: number;
  ub: number;
  uc: number;
  alpha: number;
  /** Stiffness multiplier (voicing, una corda). */
  scale: number;
}

export function feltParams(law: FeltLaw): FeltParams {
  if (law.kind === 'poly3') {
    return { kind: KIND_POLY3, a: law.a, b: law.b, c: law.c, D: law.D, ua: 0, ub: 0, uc: 0, alpha: 0, scale: 1 };
  }
  const [a, b, c] = law.load;
  const [ua, ub, uc] = law.unload;
  return { kind: KIND_EXP, a, b, c, D: 0, ua, ub, uc, alpha: law.alpha, scale: 1 };
}

/** Normal force (N, >= 0) for penetration x and penetration rate xd. */
export function feltForce(p: FeltParams, x: number, xd: number): number {
  if (x <= 0) return 0;
  if (p.kind === KIND_POLY3) {
    const fit = x * (p.c + x * (p.b + x * p.a));
    if (fit <= 0) return 0;
    const damp = 1 + p.D * xd;
    return damp > 0 ? p.scale * fit * damp : 0;
  }
  const load = x * (p.a * Math.exp(p.b * x) + p.c);
  const fl = load > 0 ? load : 0;
  if (xd >= 0) return p.scale * fl;
  const unload = x * (p.ua * Math.exp(p.ub * x) + p.uc);
  // The unloading branch must stay inside the hysteresis loop (never above loading).
  const fu = unload > 0 ? Math.min(unload, fl) : 0;
  const f = fl + (fl - fu) * Math.tanh(p.alpha * xd);
  return f > 0 ? p.scale * f : 0;
}

/** Stiffness (dF/dx) of the static part, for stability checks and tests. */
export function feltStiffness(p: FeltParams, x: number): number {
  const h = 1e-7;
  return (feltForce(p, x + h, 0) - feltForce(p, Math.max(0, x - h), 0)) / (2 * h);
}

/** Smoothed friction coefficient (or torque for joints) as a function of slip speed. */
export function frictionCoefficient(f: FrictionLaw, v: number, vt: number): number {
  const r = v / vt;
  return f.A * Math.tanh(r) + (f.B1 * r) / (1 + f.B2 * r * r * r * r);
}
