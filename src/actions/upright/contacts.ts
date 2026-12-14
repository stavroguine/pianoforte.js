/**
 * Upright action contacts and springs — Masoudi (2012), Tables A.12 (loading and
 * unloading fits F = a x e^{bx} + c x), A.13 (friction), A.15 (torsion springs) and
 * §A.4 (bridle strap law). The hysteresis blend constant α is not published: we use
 * 2000 s/m (estimated). The hammer butt spring preload is derived (see note).
 */
import type { ContactSpec, FeltLaw, FrictionLaw, Provenance, SpringSpec } from '../../spec/types';

const ALPHA = 2000;
const M = (n: number): Provenance => ({ source: 'masoudi2012', confidence: 'measured', note: `Table A.12, contact ${n}` });
const law = (load: [number, number, number], unload: [number, number, number]): FeltLaw => ({ kind: 'expHyst', load, unload, alpha: ALPHA });
const fr = (A: number, B1: number, B2: number): FrictionLaw => ({ A, B1, B2 });
const DES: Provenance = { source: 'design', confidence: 'estimated', note: 'sustain rod felt' };

const CHECK_LOAD: [number, number, number] = [2.62e3, 1.84e3, -2.37e3];
const CHECK_UNLOAD: [number, number, number] = [0.12e3, 4.13e3, 1.12e3];

export const uprightContacts: readonly ContactSpec[] = [
  { id: 'backRail', a: { body: 'ground', feature: 'backRail' }, b: { body: 'key', feature: 'underBack' }, law: law([5.52e3, 1.58e3, -0.6e3], [0.19e3, 5.04e3, 3.04e3]), role: 'other', prov: M(1) },
  { id: 'frontRail', a: { body: 'ground', feature: 'frontRail' }, b: { body: 'key', feature: 'underFront' }, law: law([2.63e3, 1.36e3, 0.8e3], [7.8, 0.36e3, 0.21e3]), role: 'frontRail', prov: M(2) },
  { id: 'capstan', a: { body: 'key', feature: 'capstan' }, b: { body: 'wippen', feature: 'heel' }, law: law([2.7e4, 1.15e3, -2.24e4], [0.42e3, 5.25e3, 2.74e3]), friction: fr(0.332, 0.73, 1), role: 'other', prov: M(3) },
  { id: 'jackHeel', a: { body: 'jack', feature: 'top' }, b: { body: 'hammer', feature: 'heel' }, law: law([1.7e4, 1.56e4, -4.87e3], [0.18e3, 4.32e4, 1.53e4]), friction: fr(0.332, 0.73, 1), role: 'escapement', prov: M(4) },
  { id: 'letoff', a: { body: 'jack', feature: 'toe' }, b: { body: 'ground', feature: 'letoffButton' }, law: law([2.62e3, 2.96e3, -1.15e3], [0.03e3, 7.99e3, 2.48e3]), friction: fr(0.434, 1.78, 1), role: 'letoff', prov: M(5) },
  { id: 'strike', a: { body: 'hammer', feature: 'crown' }, b: { body: 'ground', feature: 'string' }, law: law([2.35e4, 1.74e3, -2.41e4], [2.0e3, 4.52e3, -0.82e3]), role: 'strike', prov: M(6) },
  { id: 'restRail', a: { body: 'ground', feature: 'restRail' }, b: { body: 'hammer', feature: 'shank' }, law: law([0.14e3, 0.73e3, 0.18e3], [2.8, 1.61e3, 0.26e3]), role: 'rest', prov: M(7) },
  { id: 'check1', a: { body: 'wippen', feature: 'backcheck' }, b: { body: 'hammer', feature: 'catcher1' }, law: law([2.42e3, 1.59e3, -1.16e3], [0.12e3, 3.62e3, 1.36e3]), friction: fr(1.085, 1.78, 1), role: 'check', prov: M(8) },
  { id: 'spoon', a: { body: 'wippen', feature: 'spoon' }, b: { body: 'damper', feature: 'tail' }, law: law([7.08e4, 0.1e3, -7.03e4], [5.49e3, 0.94e3, -6.38e3]), friction: fr(0.332, 0.73, 1), role: 'other', prov: M(9) },
  { id: 'damperString', a: { body: 'damper', feature: 'felt' }, b: { body: 'ground', feature: 'damperString' }, law: law([0.28e3, 1.0e3, 0.22e3], [9.5, 2.3e3, 0.33e3]), role: 'damper', prov: M(10) },
  { id: 'jackCushion', a: { body: 'jack', feature: 'tip' }, b: { body: 'hammer', feature: 'cushion' }, law: law([0.44e3, 1.63e3, 0.5e3], [0.01e3, 3.55e3, 0.8e3]), friction: fr(0.434, 1.78, 1), role: 'escapement', prov: M(11) },
  { id: 'jackStop', a: { body: 'ground', feature: 'jackStop' }, b: { body: 'jack', feature: 'side' }, law: law([0.47e3, 1.23e3, -0.09e3], [0.03e3, 2.77e3, 0.24e3]), role: 'other', prov: M(12) },
  { id: 'check2', a: { body: 'wippen', feature: 'backcheck' }, b: { body: 'hammer', feature: 'catcher2' }, law: law(CHECK_LOAD, CHECK_UNLOAD), friction: fr(1.085, 1.78, 1), role: 'check', prov: M(13) },
  { id: 'check3', a: { body: 'wippen', feature: 'backcheck' }, b: { body: 'hammer', feature: 'catcher3' }, law: law(CHECK_LOAD, CHECK_UNLOAD), friction: fr(1.085, 1.78, 1), role: 'check', prov: M(14) },
  { id: 'sustainRod', a: { body: 'ground', feature: 'sustainRod' }, b: { body: 'damper', feature: 'tail' }, law: { kind: 'poly3', a: 5e9, b: 0, c: 3e3, D: 3 }, role: 'other', prov: DES },
];

export const uprightSprings: readonly SpringSpec[] = [
  { id: 'jackSpring', kind: 'torsion', body: 'jack', K: 0.0069, theta0: 0.4, prov: { source: 'masoudi2012', confidence: 'measured', note: 'Table A.15' } },
  {
    id: 'buttSpring', kind: 'torsion', body: 'hammer', K: 0.98e-3, theta0: -1.6,
    prov: { source: 'masoudi2012', confidence: 'derived', note: 'K from Table A.15; preload set for ~1.1 mN·m at rest in our angle convention' },
  },
  { id: 'damperSpring', kind: 'torsion', body: 'damper', K: 0.0574, theta0: 0.7, prov: { source: 'masoudi2012', confidence: 'measured', note: 'Table A.15' } },
  {
    id: 'bridle', kind: 'strap', a: { body: 'wippen', feature: 'bridle' }, b: { body: 'hammer', feature: 'strap' }, L0: 0.0455,
    poly: [3.47e7, 1.84e5, -63.45],
    prov: { source: 'masoudi2012', confidence: 'measured', note: '§A.4: K = 3.47e7 Δ² + 1.84e5 Δ − 63.45, L0 = 45.5 mm' },
  },
];
