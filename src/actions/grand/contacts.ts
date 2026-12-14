/**
 * Grand action contacts and springs — Hirschkorn (2004), Table A.8 (13 felt/leather
 * contacts: fit curve f = a x³ + b x² + c x, damping factor D, friction A/B1/B2)
 * and Section A.4 (jack spring torque, repetition spring law).
 *
 * The hammer–string contact (no. 12) is used against a compliant string here
 * (Hirschkorn used a rigid stop); the damper contacts are our own design.
 */
import type { ContactSpec, FeltLaw, FrictionLaw, Provenance, SpringSpec } from '../../spec/types';

const H = (n: number): Provenance => ({ source: 'hirschkorn2004', confidence: 'measured', note: `Table A.8, contact ${n}` });
const DES: Provenance = { source: 'design', confidence: 'estimated', note: 'damper felt, not in the measured model' };

const poly = (a: number, b: number, c: number, D: number): FeltLaw => ({ kind: 'poly3', a, b, c, D });
const fr = (A: number, B1: number, B2: number): FrictionLaw => ({ A, B1, B2 });

export const grandContacts: readonly ContactSpec[] = [
  { id: 'capstan', a: { body: 'key', feature: 'capstan' }, b: { body: 'wippen', feature: 'heel' }, law: poly(1.26e10, 3.26e7, 7.92e3, 1.877), friction: fr(0.167, 0, 1), role: 'other', prov: H(1) },
  { id: 'frontRail', a: { body: 'key', feature: 'underFront' }, b: { body: 'ground', feature: 'frontRail' }, law: poly(4.41e10, -1.02e7, 1.57e4, 1.219), role: 'frontRail', prov: H(2) },
  { id: 'backRail', a: { body: 'key', feature: 'underBack' }, b: { body: 'ground', feature: 'backRail' }, law: poly(2.42e10, -1.11e7, 6.54e3, 2.502), role: 'other', prov: H(3) },
  { id: 'backcheck', a: { body: 'key', feature: 'backcheck' }, b: { body: 'hammer', feature: 'tail' }, law: poly(5.86e11, -3.7e7, 3.11e4, 2.446), friction: fr(0.434, 1.78, 1), role: 'check', prov: H(4) },
  { id: 'jackStop', a: { body: 'wippen', feature: 'jackStop' }, b: { body: 'jack', feature: 'back' }, law: poly(5.28e9, -7.54e5, 4.42e3, 5.781), role: 'other', prov: H(5) },
  { id: 'repStop', a: { body: 'wippen', feature: 'repStop' }, b: { body: 'rep', feature: 'tail' }, law: poly(2.53e10, -9.89e6, 7.07e3, 7.732), role: 'other', prov: H(6) },
  { id: 'jackKnuckle', a: { body: 'jack', feature: 'top' }, b: { body: 'hammer', feature: 'knuckle' }, law: poly(3.92e11, 1.1e7, 3.23e4, 4.694), friction: fr(0.177, 1.85, 1), role: 'escapement', prov: H(7) },
  { id: 'letoff', a: { body: 'jack', feature: 'toe' }, b: { body: 'ground', feature: 'letoffButton' }, law: poly(7.46e10, -2.29e7, 1.32e4, 1.527), role: 'letoff', prov: H(8) },
  { id: 'jackRep', a: { body: 'jack', feature: 'side' }, b: { body: 'rep', feature: 'window' }, law: poly(6.02e10, -1.68e7, 6.96e3, 0.779), role: 'other', prov: H(9) },
  { id: 'repKnuckle', a: { body: 'rep', feature: 'top' }, b: { body: 'hammer', feature: 'knuckle' }, law: poly(1.09e12, -7.51e7, 2.23e4, 2.935), friction: fr(0.332, 0.73, 1), role: 'other', prov: H(10) },
  { id: 'dropScrew', a: { body: 'rep', feature: 'dropFace' }, b: { body: 'ground', feature: 'dropScrew' }, law: poly(8.82e11, -7.59e7, 1.67e4, 4.985), role: 'other', prov: H(11) },
  { id: 'strike', a: { body: 'hammer', feature: 'crown' }, b: { body: 'ground', feature: 'string' }, law: poly(1.81e10, 8.19e7, 1.16e4, 0.175), role: 'strike', prov: H(12) },
  { id: 'restRail', a: { body: 'hammer', feature: 'shankUnder' }, b: { body: 'ground', feature: 'restRail' }, law: poly(8.58e8, -1.11e6, 2.39e3, 8.964), role: 'rest', prov: H(13) },
  // Damper (design): felt on the string, lift felt on the key tail, sustain tray.
  { id: 'damperString', a: { body: 'ground', feature: 'stringTop' }, b: { body: 'damper', feature: 'felt' }, law: poly(1e9, 0, 2e3, 3), role: 'damper', prov: DES },
  { id: 'damperLift', a: { body: 'key', feature: 'damperLift' }, b: { body: 'damper', feature: 'lift' }, law: poly(5e9, 0, 3e3, 3), role: 'other', prov: DES },
  { id: 'damperTray', a: { body: 'ground', feature: 'damperTray' }, b: { body: 'damper', feature: 'trayPad' }, law: poly(5e9, 0, 3e3, 3), role: 'other', prov: DES },
];

export const grandSprings: readonly SpringSpec[] = [
  // Jack spring: approximately constant torque (A.4), pushing the jack back under the knuckle.
  { id: 'jackSpring', kind: 'torque', body: 'jack', T: 0.0042, prov: { source: 'hirschkorn2004', confidence: 'measured', note: 'A.4: ~constant 0.0042 N·m' } },
  // Repetition spring: T = -0.073 (θr - 0.832) (Eq. A.3).
  { id: 'repSpring', kind: 'torsion', body: 'rep', K: 0.073, theta0: 0.832, prov: { source: 'hirschkorn2004', confidence: 'measured', note: 'Eq. A.3' } },
];
