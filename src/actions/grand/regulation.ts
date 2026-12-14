/**
 * Grand action regulation points and targets.
 *
 * Each value is the PHYSICAL adjustment (mm of screw/button travel, grams of lead,
 * % of spring strength), measured from the published geometry (baseline). The
 * factory values were found by regulating the simulated action in the order a
 * technician follows (scripts/calibrate.ts), as Hirschkorn did with his model.
 *
 * Targets: Hirschkorn (2004) §2.3 regulation of the measured action, checked
 * against Steinway's published ranges (key dip .390–.420", let-off 1/32–1/16").
 */
import type { MeasureTarget, RegulationSpec } from '../../spec/types';

export const grandRegulation: readonly RegulationSpec[] = [
  {
    id: 'keyDip', part: 'frontRail', control: 'punching', unit: 'mm', baseline: 0, factory: 0.593, min: -4, max: 3, step: 0.05,
    measure: 'keyDip', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'frontRail' }, dir: [0, -1], perUnit: 1e-3 }],
  },
  {
    id: 'capstan', part: 'capstan', control: 'capstan', unit: 'mm', baseline: 0, factory: 0.065, min: -3, max: 3, step: 0.05,
    mmPerTurn: 0.8, measure: 'blow', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'key', feature: 'capstan' }, dir: [0, 1], perUnit: 1e-3 }],
  },
  {
    id: 'jackPosition', part: 'jack', control: 'screw', unit: 'mm', baseline: 0, factory: 0, min: -1.5, max: 1.5, step: 0.05,
    mmPerTurn: 0.5, level: 'technician',
    effects: [{ kind: 'moveFeature', ref: { body: 'wippen', feature: 'jackStop' }, dir: [0.969, 0.247], perUnit: 1e-3 }],
  },
  {
    id: 'repHeight', part: 'repLever', control: 'screw', unit: 'mm', baseline: 0, factory: 0, min: -1.5, max: 1.5, step: 0.05,
    mmPerTurn: 0.5, level: 'technician',
    effects: [{ kind: 'moveFeature', ref: { body: 'wippen', feature: 'repStop' }, dir: [0, 1], perUnit: 1e-3 }],
  },
  {
    id: 'letoff', part: 'letoffButton', control: 'button', unit: 'mm', baseline: 0, factory: -2.055, min: -4, max: 4, step: 0.05,
    mmPerTurn: 0.5, measure: 'letoff', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'letoffButton' }, dir: [0, -1], perUnit: 1e-3 }],
  },
  {
    id: 'drop', part: 'dropScrew', control: 'screw', unit: 'mm', baseline: 0, factory: -1.407, min: -3, max: 3, step: 0.05,
    mmPerTurn: 0.5, measure: 'drop', level: 'technician',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'dropScrew' }, dir: [0, -1], perUnit: 1e-3 }],
  },
  {
    id: 'backcheck', part: 'backcheck', control: 'wire', unit: 'mm', baseline: 0, factory: -0.139, min: -8, max: 1.5, step: 0.1,
    measure: 'check', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'key', feature: 'backcheck' }, dir: [0.904, 0.427], perUnit: 1e-3 }],
  },
  {
    id: 'restRail', part: 'restRail', control: 'rail', unit: 'mm', baseline: 0, factory: 0, min: -3, max: 3, step: 0.1,
    level: 'technician',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'restRail' }, dir: [0, 1], perUnit: 1e-3 }],
  },
  {
    id: 'repSpring', part: 'repSpring', control: 'spring', unit: '%', baseline: 100, factory: 100, min: 20, max: 220, step: 5,
    level: 'technician',
    effects: [{ kind: 'springK', spring: 'repSpring', perUnit: 0.01 }],
  },
  {
    id: 'jackSpring', part: 'jackSpring', control: 'spring', unit: '%', baseline: 100, factory: 100, min: 20, max: 220, step: 5,
    level: 'technician',
    effects: [{ kind: 'springK', spring: 'jackSpring', perUnit: 0.01 }],
  },
  {
    id: 'keyLeads', part: 'keyLeads', control: 'lead', unit: 'g', baseline: 0, factory: 0, min: -20, max: 30, step: 1,
    measure: 'downweight', level: 'technician',
    effects: [{ kind: 'addMass', body: 'key', at: [0.19, 0.012], perUnit: 1e-3 }],
  },
  {
    id: 'hammerFriction', part: 'hammerShank', control: 'pin', unit: '%', baseline: 100, factory: 100, min: 0, max: 500, step: 10,
    level: 'technician',
    effects: [{ kind: 'jointFriction', body: 'hammer', perUnit: 0.01 }],
  },
  {
    id: 'voicing', part: 'hammerHead', control: 'needle', unit: '%', baseline: 100, factory: 100, min: 40, max: 220, step: 5,
    level: 'discovery',
    effects: [{ kind: 'contactStiffness', contact: 'strike', perUnit: 0.01 }],
  },
  {
    id: 'damperTiming', part: 'damper', control: 'screw', unit: 'mm', baseline: 0, factory: 0.293, min: -4, max: 4, step: 0.1,
    measure: 'damperLift', level: 'technician',
    effects: [{ kind: 'moveFeature', ref: { body: 'damper', feature: 'lift' }, dir: [0, -1], perUnit: 1e-3 }],
  },
];

const HT = { source: 'hirschkorn2004', confidence: 'published', note: '§2.3 regulation of the test action' } as const;

export const grandTargets: readonly MeasureTarget[] = [
  { id: 'keyDip', target: 10.0, min: 9.9, max: 10.7, unit: 'mm', prov: { source: 'steinwayManual', confidence: 'published', note: 'factory .400", range .390–.420"' } },
  { id: 'blow', target: 48.0, min: 46.5, max: 49.5, unit: 'mm', prov: HT },
  { id: 'letoff', target: 1.0, min: 0.8, max: 1.6, unit: 'mm', prov: { source: 'steinwayManual', confidence: 'published', note: 'no less than 1/32", no more than 1/16"' } },
  { id: 'drop', target: 3.0, min: 2.2, max: 3.8, unit: 'mm', prov: HT },
  { id: 'check', target: 15.0, min: 12.5, max: 17.5, unit: 'mm', prov: HT },
  { id: 'damperLift', target: 50, min: 40, max: 60, unit: '%', prov: { source: 'reblitz', confidence: 'published', note: 'dampers start lifting at about half key dip' } },
  { id: 'downweight', target: 50, min: 45, max: 58, unit: 'g', prov: { source: 'reblitz', confidence: 'published', note: 'typical grand downweight' } },
  { id: 'upweight', target: 22, min: 15, max: 30, unit: 'g', prov: { source: 'reblitz', confidence: 'published', note: 'typical grand upweight' } },
];
