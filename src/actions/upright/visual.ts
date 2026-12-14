/**
 * Upright action visuals (mm, body frames of bodies.ts). The hammer frame is the
 * butt frame: the shank rises along +y and the head points towards the strings (−x).
 */
import { arc, box, hammerFelt, padOnLine, type ActionVisual, type VisualPrim } from '../../spec/visual';

const key: VisualPrim[] = [
  { kind: 'profile', part: 'key', mat: 'maple', z: [-5.5, 5.5], pts: [[-156, 0], [217, 0], [217, 20], [-156, 20]] },
  { kind: 'disc', part: 'keyLeads', mat: 'lead', c: [170, 10], r: 6.5, z: [-5.8, 5.8] },
  { kind: 'profile', part: 'balanceRail', mat: 'feltRed', z: [-6, 6], pts: box(-4, -1.5, 4, 0) },
  { kind: 'rod', part: 'capstan', mat: 'brass', a: [-141, 12], b: [-141, 28], r: 2.4, zc: 0, follow: { param: 'capstan', dir: [0, 1], perUnit: 1, spin: 450 } },
  { kind: 'disc', part: 'capstan', mat: 'brass', c: [-141, 32.6], r: 7.9, z: [-3.5, 3.5], follow: { param: 'capstan', dir: [0, 1], perUnit: 1 } },
];

const wippen: VisualPrim[] = [
  { kind: 'profile', part: 'wippen', mat: 'hornbeam', z: [-4.5, 4.5], pts: [[-8, -5], [74, -5], [76, 4], [42, 6], [-8, 5]] },
  { kind: 'profile', part: 'wippen', mat: 'hornbeam', z: [-4.5, 4.5], pts: box(28, -8, 44, -5) },
  { kind: 'profile', part: 'heel', mat: 'feltRed', z: [-5, 5], pts: box(28, -11.2, 44, -8) },
  { kind: 'profile', part: 'wippen', mat: 'hornbeam', z: [-4.5, 4.5], pts: box(28, 4, 40, 17) },
  { kind: 'rod', part: 'spoon', mat: 'brass', a: [-4, 2], b: [-7.9, 26], r: 1.3, zc: 0 },
  { kind: 'disc', part: 'spoon', mat: 'brass', c: [-7.9, 29.6], r: 4.8, z: [-1.2, 1.2], follow: { param: 'damperSpoon', dir: [-1, 0], perUnit: 1 } },
  { kind: 'rod', part: 'backcheck', mat: 'steel', a: [68, 3], b: [70, 82], r: 1.4, zc: 0 },
  { kind: 'profile', part: 'backcheck', mat: 'maple', z: [-5, 5], pts: padOnLine([66.7, 86.3], [-0.799, 0.601], 7, -3, -11), follow: { param: 'backcheck', dir: [-0.799, 0.601], perUnit: 1 } },
  { kind: 'profile', part: 'backcheck', mat: 'feltGreen', z: [-5.2, 5.2], pts: padOnLine([66.7, 86.3], [-0.799, 0.601], 7, 0, 3), follow: { param: 'backcheck', dir: [-0.799, 0.601], perUnit: 1 } },
  { kind: 'rod', part: 'bridle', mat: 'brass', a: [58, 3], b: [62, 40], r: 0.9, zc: -2.5 },
  { kind: 'disc', part: 'wippen', mat: 'brass', c: [0, 0], r: 1.6, z: [-6, 6] },
];

const jack: VisualPrim[] = [
  { kind: 'profile', part: 'jack', mat: 'hornbeam', z: [-2.4, 2.4], pts: [[-4.1, -3], [2.4, -3], [2.4, 69.5], [-3.1, 69.5], [-4.1, 68.5]] },
  { kind: 'profile', part: 'jack', mat: 'hornbeam', z: [-2.4, 2.4], pts: [[0, -1], [17, 1.4], [17, 9.4], [2, 9.4]] },
  { kind: 'disc', part: 'jack', mat: 'brass', c: [0, 0], r: 1.2, z: [-3, 3] },
];

const hammer: VisualPrim[] = [
  { kind: 'profile', part: 'butt', mat: 'hornbeam', z: [-5, 5], pts: [[-9, -6], [14, -6], [21, 4], [22, 17], [15, 30], [7, 35], [-6, 35], [-10, 18]] },
  { kind: 'profile', part: 'butt', mat: 'buckskin', z: [-5.2, 5.2], pts: [[12.6, -2], [17, 2.5], [18.7, 8], [18.6, 14], [16.6, 14], [16.5, 8], [14.8, 3.4], [11.4, 0.6]] },
  { kind: 'rod', part: 'catcher', mat: 'maple', a: [18, 16], b: [44, 21], r: 2.3, zc: 0 },
  { kind: 'profile', part: 'catcher', mat: 'maple', z: [-5, 5], pts: [[40, 12], [46, 10.5], [50, 22], [49.4, 30], [43, 30]] },
  { kind: 'profile', part: 'catcher', mat: 'buckskin', z: [-5.2, 5.2], pts: [[46, 10.5], [49.9, 10.5], [53.7, 21.7], [53.4, 30], [49.4, 30], [50, 22]] },
  { kind: 'rod', part: 'hammerShank', mat: 'maple', a: [3.1, 30], b: [3.1, 126], r: 3.2, zc: 0 },
  { kind: 'profile', part: 'hammerHead', mat: 'walnut', z: [-5.5, 5.5], pts: box(-30, 114, 8, 136) },
  { kind: 'profile', part: 'hammerHead', mat: 'underFelt', z: [-6.2, 6.2], pts: hammerFelt([-47.2, 122.2], 13.5, [-1, 0], 18, 13.5) },
  { kind: 'profile', part: 'hammerHead', mat: 'hammerFelt', z: [-6.4, 6.4], pts: hammerFelt([-49.7, 122.2], 12.3, [-1, 0], 20, 12.3) },
  { kind: 'disc', part: 'butt', mat: 'brass', c: [0, 0], r: 1.3, z: [-6, 6] },
];

const damper: VisualPrim[] = [
  { kind: 'rod', part: 'damper', mat: 'hornbeam', a: [6.4, -64], b: [0, 6], r: 2.8, zc: 0 },
  { kind: 'rod', part: 'damper', mat: 'steel', a: [0, 4], b: [-18, 100], r: 1, zc: 0 },
  { kind: 'profile', part: 'damper', mat: 'hornbeam', z: [-6, 6], pts: box(-26, 92, -14, 116) },
  { kind: 'profile', part: 'damper', mat: 'damperFelt', z: [-7, 7], pts: [[-26, 92], ...arc([13.6, 104.1], 43.9, 196, 164, 6), [-26, 116]] },
  { kind: 'disc', part: 'damper', mat: 'brass', c: [0, 0], r: 1.3, z: [-5, 5] },
];

const perNote: VisualPrim[] = [
  { kind: 'profile', part: 'frontRail', mat: 'feltRed', z: [-5, 5], pts: box(213, -12.7, 223, -2.7), follow: { param: 'keyDip', dir: [0, -1], perUnit: 1 } },
  { kind: 'profile', part: 'letoffButton', mat: 'feltRed', z: [-4.5, 4.5], pts: box(-139, 77.8, -127, 84), follow: { param: 'letoff', dir: [-0.0726, -0.9974], perUnit: 1 } },
  { kind: 'rod', part: 'letoffButton', mat: 'brass', a: [-133, 84], b: [-133, 98], r: 1.4, zc: 0, follow: { param: 'letoff', dir: [-0.0726, -0.9974], perUnit: 1, spin: 720 } },
  { kind: 'profile', part: 'hammerFlange', mat: 'hornbeam', z: [-5, 5], pts: box(-180, 124, -168, 138) },
  { kind: 'profile', part: 'damperFlange', mat: 'hornbeam', z: [-4.5, 4.5], pts: box(-202, 122, -190, 136) },
  { kind: 'profile', part: 'wippenFlange', mat: 'hornbeam', z: [-4.8, 4.8], pts: box(-184, 40, -172, 54) },
];

const spanning: VisualPrim[] = [
  { kind: 'profile', part: 'keyFrame', mat: 'keybed', z: [0, 0], pts: box(-200, -46, 240, -30) },
  { kind: 'profile', part: 'balanceRail', mat: 'hornbeam', z: [0, 0], pts: box(-14, -30, 14, -1.5) },
  { kind: 'profile', part: 'frontRail', mat: 'hornbeam', z: [0, 0], pts: box(206, -30, 230, -12.7) },
  { kind: 'profile', part: 'backRail', mat: 'hornbeam', z: [0, 0], pts: box(-160, -30, -118, -16) },
  { kind: 'profile', part: 'backRail', mat: 'feltGreen', z: [0, 0], pts: box(-160, -16, -118, -6) },
  { kind: 'profile', part: 'wippenRail', mat: 'walnut', z: [0, 0], pts: box(-194, 26, -172, 40) },
  { kind: 'profile', part: 'mainRail', mat: 'walnut', z: [0, 0], pts: box(-192, 138, -176, 158) },
  { kind: 'profile', part: 'letoffRail', mat: 'walnut', z: [0, 0], pts: box(-142, 98, -124, 106) },
  { kind: 'profile', part: 'jackStop', mat: 'feltGreen', z: [0, 0], pts: box(-143.7, 104, -139.5, 120) },
  { kind: 'profile', part: 'jackStop', mat: 'walnut', z: [0, 0], pts: box(-139.5, 102, -128, 122) },
  { kind: 'profile', part: 'restRail', mat: 'feltGreen', z: [0, 0], pts: [[-133.5, 178], [-129.5, 178], [-125.7, 206], [-129.7, 206]], follow: { param: 'hammerRail', dir: [-1, 0], perUnit: 1 }, pedal: 'soft' },
  { kind: 'profile', part: 'restRail', mat: 'walnut', z: [0, 0], pts: [[-129.5, 176], [-117, 176], [-113, 208], [-125.7, 208]], follow: { param: 'hammerRail', dir: [-1, 0], perUnit: 1 }, pedal: 'soft' },
  { kind: 'disc', part: 'sustainRod', mat: 'feltRed', c: [-183.5, 70], r: 3, z: [0, 0], pedal: 'sustain' },
];

export const uprightVisual: ActionVisual = {
  bodies: { key, wippen, jack, hammer, damper },
  perNote,
  spanning,
  links: [
    { part: 'jackSpring', kind: 'coil', a: { body: 'wippen', p: [22, 5] }, b: { body: 'jack', p: [-3, 12] }, z: 0 },
    { part: 'bridle', kind: 'strap', a: { body: 'wippen', p: [62, 40] }, b: { body: 'hammer', p: [40.2, 11.2] }, z: -2.5 },
    { part: 'buttSpring', kind: 'coil', a: { body: 'hammer', p: [-6, 22] }, b: { body: 'ground', p: [-182, 150] }, z: 3.5 },
  ],
  string: { a: [-223.5, 322], b: [-223.5, -60], r: 0.53, spacing: 2.3 },
  keyCrank: { from: 20, to: 70 },
  keytop: {
    white: [[70, 20], [228, 20], [228, 25.1], [70, 25.1]],
    black: [[82, 20], [178, 20], [176, 32], [86, 32]],
  },
  focus: [-20, 112],
};
