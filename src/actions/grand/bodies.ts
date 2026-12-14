/**
 * Grand action bodies and fixed frame — transcribed from Hirschkorn (2004),
 * Appendix A, Tables A.1–A.7 and A.9 (Boston GP grand action, key 52; a
 * Steinway-designed action, measured with Steinway & Sons' collaboration).
 *
 * Frames: origin at each body's centre pin, axes parallel to the world at zero
 * angle; +x towards the player, +y up; world origin at the key balance pin
 * (Hirschkorn's Pg1). Child angles (jack, repetition lever) are measured from
 * the wippen, exactly as in the thesis.
 *
 * The damper is NOT part of Hirschkorn's model: it is our own design (flagged
 * 'design' / 'estimated'), sized to lift at about half key dip as regulation
 * guides require.
 */
import type { BodySpec, Provenance, Shape } from '../../spec/types';

const H = (note?: string): Provenance => ({ source: 'hirschkorn2004', confidence: 'measured', note });
const D = (note: string): Provenance => ({ source: 'design', confidence: 'estimated', note });

/** Fixed frame features (world coordinates). */
export const grandGround: Readonly<Record<string, Shape>> = {
  frontRail: { kind: 'circle', c: [0.2172, -0.0077], r: 0.005 }, // Pg4: front rail punching
  backRail: { kind: 'circle', c: [-0.2037, -0.0105], r: 0.005 }, // Pg5: back rail cloth
  letoffButton: { kind: 'line', p: [-0.058, 0.064], n: [0, -1], half: 0.006 }, // Pg6
  dropScrew: { kind: 'circle', c: [-0.0843, 0.1132], r: 0.0033 }, // Pg7
  restRail: { kind: 'circle', c: [-0.1921, 0.0766], r: 0.005 }, // Pg8: hammer rest rail
  string: { kind: 'line', p: [-0.2196, 0.1706], n: [0, -1], half: 0.05 }, // Pg9: string (underside)
  // Our additions (design): top of the string under the damper felt, and the damper tray.
  stringTop: { kind: 'line', p: [-0.262, 0.1711], n: [0, 1], half: 0.02 },
  damperTray: { kind: 'line', p: [-0.222, 0.0151], n: [0, 1], half: 0.03 },
};

export const grandBodies: readonly BodySpec[] = [
  {
    id: 'key',
    parent: null,
    pin: [0, 0], // Pg1: balance pin
    mass: 0.12008,
    inertia: 2.75e-3,
    com: [0.0514, 0.0158],
    friction: { A: 0.0122, B1: 0, B2: 0 },
    angle0: 0.03,
    prov: H('Table A.1 mass/inertia, Table A.3 geometry, Table A.9 friction'),
    features: {
      finger: { kind: 'point', c: [0.2278, 0.0261] }, // Pk2: force application (key front top)
      capstan: { kind: 'circle', c: [-0.1176, 0.0259], r: 0.0097 }, // Pk3
      underFront: { kind: 'line', p: [0.2175, 0.0], n: [0, -1], half: 0.012 }, // Pk4
      underBack: { kind: 'line', p: [-0.2208, 0.001], n: [-0.041, -0.999], half: 0.03 }, // Pk5
      backcheck: { kind: 'line', p: [-0.2192, 0.0817], n: [0.904, 0.427], half: 0.012 }, // Pk6
      damperLift: { kind: 'circle', c: [-0.214, 0.027], r: 0.003 }, // design: damper lift felt
    },
  },
  {
    id: 'wippen',
    parent: null,
    pin: [-0.181, 0.0528], // Pg2
    mass: 0.01196,
    inertia: 1.69e-5,
    com: [0.0502, -0.0018],
    friction: { A: 0.000397, B1: 0, B2: 0 },
    angle0: 0.03,
    prov: H('Tables A.1, A.4, A.9'),
    features: {
      jackStop: { kind: 'line', p: [0.0759, 0.0189], n: [0.969, 0.247], half: 0.008 }, // Pw4
      heel: { kind: 'circle', c: [0.0595, 0.003], r: 0.0253 }, // Pw5: heel cushion
      repStop: { kind: 'line', p: [0.017, 0.0015], n: [0, 1], half: 0.008 }, // Pw6
    },
  },
  {
    id: 'jack',
    parent: 'wippen',
    pin: [0.0989, -0.0035], // Pw2
    mass: 0.00265,
    inertia: 7.78e-7,
    com: [0.0008, 0.0195],
    friction: { A: 0.000397, B1: 0, B2: 0 },
    angle0: 0.32,
    prov: H('Tables A.1, A.5, A.9'),
    features: {
      top: { kind: 'hybrid', c: [-0.001, 0.0495], r: 0.001, a0: 1.571, a1: 3.142 }, // Pj2
      toe: { kind: 'circle', c: [0.0247, -0.005], r: 0.0021 }, // Pj3: jack tender
      back: { kind: 'circle', c: [-0.0097, 0.03], r: 0.005 }, // Pj4
      side: { kind: 'line', p: [0.0031, 0.0477], n: [1, 0], half: 0.01 }, // Pj5
    },
  },
  {
    id: 'rep',
    parent: 'wippen',
    pin: [0.0483, 0.0275], // Pw3
    mass: 0.00371,
    inertia: 4.1e-6,
    com: [0.0021, -0.0012],
    friction: { A: 0.00247, B1: 0, B2: 0 },
    angle0: 0.32,
    prov: H('Tables A.1, A.6, A.9'),
    features: {
      top: { kind: 'hybrid', c: [0.0363, -0.0521], r: 0.0552, a0: 1.3, a1: 1.571 }, // Pr2
      tail: { kind: 'circle', c: [-0.0361, -0.0093], r: 0.005 }, // Pr3
      window: { kind: 'circle', c: [0.0527, -0.0009], r: 0.005 }, // Pr4
      dropFace: { kind: 'line', p: [0.0561, 0.0017], n: [0.317, 0.948], half: 0.006 }, // Pr5
    },
  },
  {
    id: 'hammer',
    parent: null,
    pin: [-0.0883, 0.1166], // Pg3
    mass: 0.01174,
    inertia: 2.9e-5,
    com: [-0.1022, 0.0145],
    friction: { A: 0.00101, B1: 0, B2: 0 },
    angle0: 0.29,
    prov: H('Tables A.1, A.7, A.9'),
    features: {
      knuckle: { kind: 'circle', c: [-0.017, -0.0091], r: 0.0044 }, // Ph2
      tail: { kind: 'circle', c: [-0.0813, -0.0025], r: 0.0549 }, // Ph3
      crown: { kind: 'circle', c: [-0.1321, 0.0356], r: 0.0102 }, // Ph4
      shankUnder: { kind: 'line', p: [-0.11, -0.0031], n: [0, -1], half: 0.02 }, // Ph5
    },
  },
  {
    id: 'damper',
    parent: null,
    joint: 'slider',
    axis: [0, 1],
    pin: [-0.262, 0.1711], // reference: felt bottom resting on the string top
    mass: 0.016,
    inertia: 1e-6,
    com: [0.02, -0.06],
    friction: { A: 0.02, B1: 0, B2: 0 }, // N, guide-rail bushing
    angle0: 0,
    prov: D('effective mass of underlever + wire + head; lifts ~5 mm at full dip'),
    features: {
      felt: { kind: 'circle', c: [0, 0.02], r: 0.02 },
      lift: { kind: 'line', p: [0.048, -0.1423], n: [0, -1], half: 0.01 },
      trayPad: { kind: 'circle', c: [0.04, -0.15], r: 0.002 },
    },
  },
];
