import { describe, expect, it } from 'vitest';
import type { ActionSpec, BodySpec } from '../spec/types';
import { Dynamics, GRAVITY } from './dynamics';
import { buildModel } from './model';
import { grandStrings } from '../actions/strings';

const prov = { source: 'design', confidence: 'estimated' } as const;

/** A frictionless double pendulum (with a slider) expressed as an action spec. */
function pendulumSpec(): ActionSpec {
  const body = (id: string, parent: string | null, pin: [number, number], angle0: number): BodySpec => ({
    id,
    parent,
    pin,
    mass: 0.02,
    inertia: 2e-6,
    com: [0.05, 0],
    friction: { A: 0, B1: 0, B2: 0 },
    angle0,
    prov,
    features: { finger: { kind: 'point', c: [0.1, 0] } },
  });
  return {
    id: 'grand',
    instrument: 'test',
    measuredOn: 'test',
    bodies: [
      body('key', null, [0, 0], 0.3),
      body('hammer', 'key', [0.1, 0], -0.8),
      { ...body('damper', null, [0.5, 0], 0.01), joint: 'slider', axis: [0.6, 0.8] },
    ],
    ground: { string: { kind: 'line', p: [10, 10], n: [0, -1] }, tray: { kind: 'line', p: [10, -10], n: [0, 1] } },
    contacts: [],
    springs: [],
    regulation: [],
    targets: [],
    strings: grandStrings,
    unaCordaShift: 0,
    landmarks: {
      fingerPoint: { body: 'key', feature: 'finger' },
      keyFront: { body: 'key', feature: 'finger' },
      hammerCrown: { body: 'hammer', feature: 'finger' },
      string: { body: 'ground', feature: 'string' },
      strikeDir: [0, 1],
      key: 'key',
      hammer: 'hammer',
      jack: 'hammer',
      damper: 'damper',
      sustainFeature: { body: 'ground', feature: 'tray' },
      sustainTravel: [0, 0],
      softFeature: null,
      softTravel: [0, 0],
    },
  };
}

function energy(d: Dynamics): number {
  d.kinematics();
  let e = 0;
  const v = { vx: 0, vy: 0 };
  d.model.bodies.forEach((b, i) => {
    const x = d.pointX(i, b.comX, b.comY);
    const y = d.pointY(i, b.comX, b.comY);
    d.pointVel(i, x, y, v);
    e += 0.5 * b.mass * (v.vx * v.vx + v.vy * v.vy) + 0.5 * b.inertia * d.om[i] * d.om[i] + b.mass * GRAVITY * y;
  });
  return e;
}

describe('Dynamics', () => {
  it('conserves energy for a frictionless chain without contacts', () => {
    const d = new Dynamics(buildModel(pendulumSpec(), {}, { note: 60, black: false }));
    const e0 = energy(d);
    for (let i = 0; i < 20000; i++) d.step(2e-5);
    const e1 = energy(d);
    expect(Math.abs(e1 - e0)).toBeLessThan(1e-4 * Math.abs(e0) + 2e-5);
    expect(d.qd.some((v) => Math.abs(v) > 0.1)).toBe(true);
  });

  it('point velocities match finite differences of positions', () => {
    const d = new Dynamics(buildModel(pendulumSpec(), {}, { note: 60, black: false }));
    d.qd.set([1.3, -2.1, 0.4]);
    d.kinematics();
    const v = { vx: 0, vy: 0 };
    const x0 = d.pointX(1, 0.07, 0.01);
    const y0 = d.pointY(1, 0.07, 0.01);
    d.pointVel(1, x0, y0, v);
    const h = 1e-7;
    for (let i = 0; i < 3; i++) d.q[i] += h * d.qd[i];
    d.kinematics();
    expect((d.pointX(1, 0.07, 0.01) - x0) / h).toBeCloseTo(v.vx, 4);
    expect((d.pointY(1, 0.07, 0.01) - y0) / h).toBeCloseTo(v.vy, 4);
  });

  it('moves a slider body only along its axis', () => {
    const d = new Dynamics(buildModel(pendulumSpec(), {}, { note: 60, black: false }));
    for (let i = 0; i < 1000; i++) d.step(2e-5);
    // Gravity component along the axis (0.6, 0.8) accelerates the slider downwards along it.
    expect(d.qd[2]).toBeLessThan(0);
    expect(d.qd[2]).toBeCloseTo(-GRAVITY * 0.8 * 0.02, 3);
  });
});
