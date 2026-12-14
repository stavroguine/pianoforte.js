/**
 * Upright (vertical) action bodies and fixed frame — from Masoudi (2012),
 * Appendix A (Tables A.1–A.11, A.14), a prototype vertical action measured at the
 * University of Waterloo.
 *
 * Frame resolution (ours): key, wippen, jack and damper frames are parallel to the
 * world at zero angle; the hammer butt frame too, with the shank frame rotated
 * +90° in it (shank points up) and the head frame equal to the shank frame. This
 * reproduces the published rest-rail contact point exactly. Butt, shank and head
 * are merged into one rigid "hammer" body (combined mass / inertia computed from
 * Tables A.1–A.2). The backcheck is merged into the wippen (rigid wire) and its felt
 * position is OUR design, as is the bridle-wire anchor and the sustain rod.
 */
import type { BodySpec, Provenance, Shape } from '../../spec/types';

const M = (note: string): Provenance => ({ source: 'masoudi2012', confidence: 'measured', note });
const DER = (note: string): Provenance => ({ source: 'masoudi2012', confidence: 'derived', note });

export const uprightGround: Readonly<Record<string, Shape>> = {
  backRail: { kind: 'circle', c: [-0.139, -0.388], r: 0.382 }, // Gp2: key rest rail felt
  frontRail: { kind: 'circle', c: [0.218, -0.0407], r: 0.038 }, // Gp3: front rail punching
  string: { kind: 'line', p: [-0.223, 0.327], n: [0.9999, 0.0106], half: 0.15 }, // Gp6
  damperString: { kind: 'line', p: [-0.222, 0.232], n: [0.9999, 0.0106], half: 0.03 }, // Gp9
  restRail: { kind: 'circle', c: [0.003, 0.151], r: 0.142 }, // Gp8: hammer rail felt
  letoffButton: { kind: 'line', p: [-0.133, 0.0774], n: [-0.0726, -0.9974], half: 0.008 }, // Gp10
  jackStop: { kind: 'circle', c: [-0.113, 0.112], r: 0.0307 }, // Gp11: jack stop rail
  sustainRod: { kind: 'circle', c: [-0.1835, 0.07], r: 0.003 }, // design: damper lift rod
};

export const uprightBodies: readonly BodySpec[] = [
  {
    id: 'key',
    parent: null,
    pin: [0, 0], // Gp1: balance pin
    mass: 0.1176,
    inertia: 1.741e-3,
    com: [-0.0463, 0.0131],
    friction: { A: 0.0079, B1: 0, B2: 0 },
    angle0: 0.04,
    prov: M('Tables A.1, A.4, A.14'),
    features: {
      finger: { kind: 'point', c: [0.225, 0.0251] }, // Kp5
      capstan: { kind: 'circle', c: [-0.141, 0.0326], r: 0.0079 }, // Kp2
      underBack: { kind: 'line', p: [-0.149, 0], n: [0, -1], half: 0.02 }, // Kp3
      underFront: { kind: 'line', p: [0.217, 0.000286], n: [0, -1], half: 0.012 }, // Kp4
    },
  },
  {
    id: 'wippen',
    parent: null,
    pin: [-0.178, 0.0489], // Gp4
    mass: 0.01473,
    inertia: 3.705e-5,
    com: [0.04096, 0.02562],
    friction: { A: 7.94e-4, B1: 0, B2: 0 },
    angle0: -0.07,
    prov: DER('wippen (A.1) + backcheck (A.1) + backcheck wire (A.2) merged'),
    features: {
      heel: { kind: 'line', p: [0.0359, -0.0112], n: [0, -1], half: 0.008 }, // Wp2
      spoon: { kind: 'circle', c: [-0.0079, 0.0296], r: 0.0048 }, // Wp3: damper spoon
      backcheck: { kind: 'line', p: [0.0667, 0.0863], n: [-0.799, 0.601], half: 0.006 }, // design
      bridle: { kind: 'point', c: [0.062, 0.04] }, // design: bridle wire tip
    },
  },
  {
    id: 'jack',
    parent: 'wippen',
    pin: [0.0338, 0.0145], // Wp5
    mass: 2.883e-3,
    inertia: 1.892e-6,
    com: [0.0012, 0.0256],
    friction: { A: 3.97e-4, B1: 0, B2: 0 },
    angle0: 0.08,
    prov: M('Tables A.1, A.7, A.14'),
    features: {
      top: { kind: 'hybrid', c: [-0.0031, 0.0685], r: 0.001, a0: 1.62, a1: 3.148 }, // Jp2
      toe: { kind: 'circle', c: [0.0131, 0.0054], r: 0.004 }, // Jp3
      tip: { kind: 'circle', c: [-0.0031, 0.0685], r: 0.001 }, // Jp4
      side: { kind: 'line', p: [0.0024, 0.0514], n: [0.9996, 0.0272], half: 0.01 }, // Jp5
    },
  },
  {
    id: 'hammer',
    parent: null,
    pin: [-0.173, 0.131], // Gp7: butt flange centre
    mass: 0.01704,
    inertia: 6.36e-5,
    com: [-0.00952, 0.07084],
    friction: { A: 0.0025, B1: 0, B2: 0 },
    angle0: -0.46,
    prov: DER('butt + shank + head merged (Tables A.1, A.2, A.8, A.9, A.11)'),
    features: {
      heel: { kind: 'circle', c: [0.0095, 0.0132], r: 0.0092 }, // Hbp4: butt leather
      cushion: { kind: 'line', p: [0.0126, 0.003], n: [0.9948, 0.1016], half: 0.006 }, // Hbp5
      catcher1: { kind: 'circle', c: [0.0448, 0.0156], r: 0.0051 }, // Hbp6
      catcher2: { kind: 'circle', c: [0.0492, 0.0217], r: 0.0005 }, // Hbp7
      catcher3: { kind: 'circle', c: [0.0489, 0.0279], r: 0.0005 }, // Hbp8
      strap: { kind: 'point', c: [0.0402, 0.0112] }, // Hbp3: bridle strap
      shank: { kind: 'line', p: [0.0059, 0.0941], n: [1, 0], half: 0.03 }, // Hsp3
      crown: { kind: 'circle', c: [-0.0497, 0.1222], r: 0.0123 }, // Hp2
    },
  },
  {
    id: 'damper',
    parent: null,
    pin: [-0.196, 0.129], // Gp5: damper flange centre
    mass: 0.01318,
    inertia: 5.668e-5,
    com: [-0.0049, 0.0398],
    friction: { A: 0.0049, B1: 0, B2: 0 },
    angle0: -0.035,
    prov: M('Tables A.1, A.10, A.14'),
    features: {
      tail: { kind: 'line', p: [0.0064, -0.051], n: [0.9974, 0.0723], half: 0.015 }, // Dp2
      felt: { kind: 'circle', c: [0.0136, 0.1041], r: 0.0439 }, // Dp3
    },
  },
];
