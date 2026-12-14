/**
 * Grand action visuals (mm, body frames of bodies.ts). Shapes are drawn around the
 * measured contact features (knuckle, crown, capstan, heel…) so what is seen is
 * what is simulated.
 */
import { arc, box, hammerFelt, padOnLine, type ActionVisual, type VisualPrim } from '../../spec/visual';

const KEY_Z: [number, number] = [-5.5, 5.5];

const key: VisualPrim[] = [
  { kind: 'profile', part: 'key', mat: 'maple', z: KEY_Z, pts: [[-221, 0], [217.5, 0], [217.5, 21], [-221, 21]] },
  { kind: 'disc', part: 'keyLeads', mat: 'lead', c: [190, 11], r: 7, z: [-5.8, 5.8] },
  { kind: 'disc', part: 'keyLeads', mat: 'lead', c: [166, 11], r: 7, z: [-5.8, 5.8] },
  { kind: 'profile', part: 'balanceRail', mat: 'feltRed', z: [-6, 6], pts: box(-4, -1.5, 4, 0) },
  { kind: 'rod', part: 'capstan', mat: 'brass', a: [-117.6, 14], b: [-117.6, 30], r: 2.4, zc: 0, follow: { param: 'capstan', dir: [0, 1], perUnit: 1, spin: 450 } },
  { kind: 'disc', part: 'capstan', mat: 'brass', c: [-117.6, 29.5], r: 5.2, z: [-5.2, 5.2], follow: { param: 'capstan', dir: [0, 1], perUnit: 1 } },
  { kind: 'profile', part: 'backcheck', mat: 'maple', z: [-4, 4], pts: box(-206, 21, -188, 28) },
  { kind: 'rod', part: 'backcheck', mat: 'steel', a: [-197, 27], b: [-216, 72], r: 1.1, zc: 0 },
  { kind: 'profile', part: 'backcheck', mat: 'maple', z: [-6, 6], pts: padOnLine([-219.2, 81.7], [0.904, 0.427], 12, -3, -11), follow: { param: 'backcheck', dir: [0.904, 0.427], perUnit: 1 } },
  { kind: 'profile', part: 'backcheck', mat: 'buckskin', z: [-6.2, 6.2], pts: padOnLine([-219.2, 81.7], [0.904, 0.427], 12, 0, 3), follow: { param: 'backcheck', dir: [0.904, 0.427], perUnit: 1 } },
  { kind: 'profile', part: 'damper', mat: 'feltRed', z: [-4, 4], pts: box(-217, 21, -211, 30) },
];

const wippen: VisualPrim[] = [
  { kind: 'profile', part: 'wippen', mat: 'hornbeam', z: [-4.5, 4.5], pts: [[-8, -6], [106, -8], [106, 1], [80, 2], [62, 3], [20, 3], [-8, 5]] },
  { kind: 'profile', part: 'wippen', mat: 'hornbeam', z: [-4.5, 4.5], pts: box(50, -18, 69, -6) },
  { kind: 'profile', part: 'wippen', mat: 'feltRed', z: [-5, 5], pts: [[50, -18], [69, -18], ...arc([59.5, 3], 25.3, -68, -112, 8)] },
  { kind: 'profile', part: 'wippen', mat: 'hornbeam', z: [-4.5, 4.5], pts: box(44, 0, 52, 31) },
  { kind: 'profile', part: 'wippen', mat: 'feltGreen', z: [-4.5, 4.5], pts: box(9, -0.5, 25, 1.5), follow: { param: 'repHeight', dir: [0, 1], perUnit: 1 } },
  { kind: 'rod', part: 'jack', mat: 'brass', a: [73, 3], b: [74.5, 17], r: 1.2, zc: 0, follow: { param: 'jackPosition', dir: [0.969, 0.247], perUnit: 1 } },
  { kind: 'disc', part: 'wippen', mat: 'brass', c: [0, 0], r: 1.6, z: [-6, 6] },
];

const jack: VisualPrim[] = [
  { kind: 'profile', part: 'jack', mat: 'hornbeam', z: [-2.2, 2.2], pts: [[-2, -4], [3.1, -4], [3.1, 50.5], [-1, 50.5], [-2, 49.5]] },
  { kind: 'profile', part: 'jack', mat: 'hornbeam', z: [-2.2, 2.2], pts: [[0, -7], [27, -7.5], [27, -2.5], [2, -1.5]] },
  { kind: 'profile', part: 'jack', mat: 'hornbeam', z: [-2.2, 2.2], pts: box(-12, 26, -2, 34) },
  { kind: 'disc', part: 'jack', mat: 'brass', c: [0, 0], r: 1.2, z: [-3, 3] },
];

const repLever = (z0: number, z1: number): VisualPrim => ({
  kind: 'profile', part: 'repLever', mat: 'hornbeam', z: [z0, z1],
  pts: [[-41, -12], [-30, -6], [-5, -2], [12, 1.2], [36, 3.1], [51, 2.6], [58, 0.5], [58, -5], [40, -7], [10, -6], [-30, -11], [-41, -15]],
});

const rep: VisualPrim[] = [
  repLever(-5.2, -2.5),
  repLever(2.5, 5.2),
  { kind: 'profile', part: 'repLever', mat: 'buckskin', z: [-5.4, 5.4], pts: [[34, 2.4], [52, 1.8], [52, 3.2], [34, 3.8]] },
  { kind: 'disc', part: 'repLever', mat: 'brass', c: [0, 0], r: 1.2, z: [-6, 6] },
];

const hammer: VisualPrim[] = [
  { kind: 'rod', part: 'hammerShank', mat: 'maple', a: [2, 0], b: [-126, 1], r: 3.1, zc: 0 },
  { kind: 'disc', part: 'knuckle', mat: 'buckskin', c: [-17, -9.1], r: 4.4, z: [-6, 6] },
  { kind: 'profile', part: 'knuckle', mat: 'maple', z: [-3, 3], pts: box(-22, -6, -12, 0) },
  { kind: 'profile', part: 'hammerHead', mat: 'walnut', z: [-5.5, 5.5], pts: [[-140, -27.5], [-124, -27.5], [-122, -10], [-122, 13], [-142, 13], [-142, -10]] },
  { kind: 'profile', part: 'hammerHead', mat: 'underFelt', z: [-6.2, 6.2], pts: hammerFelt([-132.1, 33.5], 11.5, [0, 1], 21, 11.5) },
  { kind: 'profile', part: 'hammerHead', mat: 'hammerFelt', z: [-6.4, 6.4], pts: hammerFelt([-132.1, 35.6], 10.2, [0, 1], 22, 10.2) },
  { kind: 'disc', part: 'hammerShank', mat: 'brass', c: [0, 0], r: 1.3, z: [-5, 5] },
];

const damper: VisualPrim[] = [
  { kind: 'profile', part: 'damper', mat: 'damperFelt', z: [-7, 7], pts: box(-12, 0, 12, 9) },
  { kind: 'profile', part: 'damper', mat: 'walnut', z: [-6, 6], pts: box(-10, 9, 10, 24) },
  { kind: 'rod', part: 'damper', mat: 'steel', a: [0, 10], b: [0, -138], r: 1.1, zc: 0 },
  { kind: 'profile', part: 'damper', mat: 'hornbeam', z: [-4, 4], pts: box(-30, -146, 56, -138) },
  { kind: 'profile', part: 'damper', mat: 'feltGreen', z: [-4.2, 4.2], pts: box(38, -142.3, 56, -138), follow: { param: 'damperTiming', dir: [0, -1], perUnit: 1 } },
];

const perNote: VisualPrim[] = [
  { kind: 'profile', part: 'frontRail', mat: 'feltRed', z: [-5, 5], pts: box(212.2, -12.7, 222.2, -2.7), follow: { param: 'keyDip', dir: [0, -1], perUnit: 1 } },
  { kind: 'profile', part: 'letoffButton', mat: 'feltRed', z: [-5, 5], pts: box(-63, 64, -53, 70), follow: { param: 'letoff', dir: [0, -1], perUnit: 1 } },
  { kind: 'rod', part: 'letoffButton', mat: 'brass', a: [-58, 70], b: [-58, 97], r: 1.5, zc: 0, follow: { param: 'letoff', dir: [0, -1], perUnit: 1, spin: 720 } },
  { kind: 'disc', part: 'dropScrew', mat: 'leather', c: [-84.3, 113.2], r: 3.3, z: [-3, 3], follow: { param: 'drop', dir: [0, -1], perUnit: 1 } },
  { kind: 'rod', part: 'dropScrew', mat: 'brass', a: [-84.3, 115], b: [-84.3, 132], r: 1.5, zc: 0, follow: { param: 'drop', dir: [0, -1], perUnit: 1, spin: 720 } },
  { kind: 'profile', part: 'hammerFlange', mat: 'hornbeam', z: [-5, 5], pts: [[-8, 120], [12, 120], [12, 106], [6, 106], [6, 112], [-8, 112]].map(([x, y]) => [x - 88.3, y] as const) },
  { kind: 'profile', part: 'wippenFlange', mat: 'hornbeam', z: [-4.8, 4.8], pts: box(-188, 44, -174, 58) },
  { kind: 'profile', part: 'damperGuide', mat: 'feltGreen', z: [-4, 4], pts: box(-266, 116, -258, 124) },
];

const spanning: VisualPrim[] = [
  { kind: 'profile', part: 'keyFrame', mat: 'keybed', z: [0, 0], pts: box(-270, -46, 250, -30) },
  { kind: 'profile', part: 'balanceRail', mat: 'hornbeam', z: [0, 0], pts: box(-14, -30, 14, -1.5) },
  { kind: 'profile', part: 'frontRail', mat: 'hornbeam', z: [0, 0], pts: box(205, -30, 230, -12.7) },
  { kind: 'profile', part: 'backRail', mat: 'hornbeam', z: [0, 0], pts: box(-216, -30, -191, -14) },
  { kind: 'profile', part: 'backRail', mat: 'feltGreen', z: [0, 0], pts: box(-216, -14, -191, -5.5) },
  { kind: 'profile', part: 'wippenRail', mat: 'walnut', z: [0, 0], pts: box(-196, 30, -168, 44) },
  { kind: 'profile', part: 'mainRail', mat: 'walnut', z: [0, 0], pts: box(-104, 120, -50, 134) },
  { kind: 'profile', part: 'letoffRail', mat: 'walnut', z: [0, 0], pts: box(-68, 97, -48, 106) },
  { kind: 'disc', part: 'restRail', mat: 'feltGreen', c: [-192.1, 76.6], r: 5, z: [0, 0], follow: { param: 'restRail', dir: [0, 1], perUnit: 1 } },
  { kind: 'profile', part: 'restRail', mat: 'walnut', z: [0, 0], pts: box(-197, 50, -187, 73), follow: { param: 'restRail', dir: [0, 1], perUnit: 1 } },
  { kind: 'profile', part: 'damperTray', mat: 'walnut', z: [0, 0], pts: box(-250, 9, -190, 15.1), pedal: 'sustain' },
  { kind: 'profile', part: 'damperGuide', mat: 'walnut', z: [0, 0], pts: box(-280, 108, -246, 116) },
  { kind: 'profile', part: 'string', mat: 'brass', z: [0, 0], pts: box(-150, 171, -140, 182) },
];

export const grandVisual: ActionVisual = {
  bodies: { key, wippen, jack, rep, hammer, damper },
  perNote,
  spanning,
  links: [
    { part: 'repSpring', kind: 'coil', a: { body: 'wippen', p: [26, 4] }, b: { body: 'rep', p: [-24, -6.5] }, z: 0 },
    { part: 'jackSpring', kind: 'coil', a: { body: 'wippen', p: [86, 2] }, b: { body: 'jack', p: [10, -4] }, z: 0 },
  ],
  string: { a: [-145.6, 171.1], b: [-560, 171.1], r: 0.5, spacing: 2.3 },
  keyCrank: { from: 20, to: 70 },
  keytop: {
    white: [[77, 21], [228.5, 21], [228.5, 26.1], [77, 26.1]],
    black: [[86, 21], [178, 21], [176, 33], [90, 33]],
  },
  focus: [-60, 25],
};
