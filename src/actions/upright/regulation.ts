/**
 * Upright action regulation points and targets.
 * Targets: Steinway World-Wide Technical Reference Guide, as quoted by Masoudi
 * (2012) §4.2.3 for the regulation of the vertical action (key dip 10.5 mm, blow
 * 48 mm, backcheck 15 mm, lost motion ~1 mm, let-off 2 mm, dampers start moving
 * at about half the hammer travel). Factory values come from scripts/calibrate.ts.
 */
import type { MeasureTarget, Provenance, RegulationSpec } from '../../spec/types';

export const uprightRegulation: readonly RegulationSpec[] = [
  {
    id: 'keyDip', part: 'frontRail', control: 'punching', unit: 'mm', baseline: 0, factory: -1.738, min: -4, max: 3, step: 0.05,
    measure: 'keyDip', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'frontRail' }, dir: [0, -1], perUnit: 1e-3 }],
  },
  {
    id: 'hammerRail', part: 'restRail', control: 'rail', unit: 'mm', baseline: 0, factory: 0.159, min: -4, max: 6, step: 0.1,
    measure: 'blow', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'restRail' }, dir: [-1, 0], perUnit: 1e-3 }],
  },
  {
    id: 'capstan', part: 'capstan', control: 'capstan', unit: 'mm', baseline: 0, factory: 0.074, min: -4, max: 4, step: 0.05,
    mmPerTurn: 0.8, measure: 'lostMotion', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'key', feature: 'capstan' }, dir: [0, 1], perUnit: 1e-3 }],
  },
  {
    id: 'letoff', part: 'letoffButton', control: 'button', unit: 'mm', baseline: 0, factory: 0.337, min: -4, max: 4, step: 0.05,
    mmPerTurn: 0.5, measure: 'letoff', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'ground', feature: 'letoffButton' }, dir: [-0.0726, -0.9974], perUnit: 1e-3 }],
  },
  {
    id: 'backcheck', part: 'backcheck', control: 'wire', unit: 'mm', baseline: 0, factory: -1.489, min: -5, max: 5, step: 0.1,
    measure: 'check', level: 'discovery',
    effects: [{ kind: 'moveFeature', ref: { body: 'wippen', feature: 'backcheck' }, dir: [-0.799, 0.601], perUnit: 1e-3 }],
  },
  {
    id: 'bridle', part: 'bridle', control: 'strap', unit: 'mm', baseline: 0, factory: 0, min: -6, max: 10, step: 0.5,
    level: 'technician',
    effects: [{ kind: 'strapLength', spring: 'bridle', perUnit: 1e-3 }],
  },
  {
    id: 'damperSpoon', part: 'spoon', control: 'wire', unit: 'mm', baseline: 0, factory: 1.184, min: -4, max: 4, step: 0.1,
    measure: 'damperLift', level: 'technician',
    effects: [{ kind: 'moveFeature', ref: { body: 'wippen', feature: 'spoon' }, dir: [-1, 0], perUnit: 1e-3 }],
  },
  {
    id: 'jackSpring', part: 'jackSpring', control: 'spring', unit: '%', baseline: 100, factory: 100, min: 20, max: 220, step: 5,
    level: 'technician', effects: [{ kind: 'springK', spring: 'jackSpring', perUnit: 0.01 }],
  },
  {
    id: 'buttSpring', part: 'buttSpring', control: 'spring', unit: '%', baseline: 100, factory: 100, min: 0, max: 250, step: 5,
    level: 'technician', effects: [{ kind: 'springK', spring: 'buttSpring', perUnit: 0.01 }],
  },
  {
    id: 'damperSpring', part: 'damperSpring', control: 'spring', unit: '%', baseline: 100, factory: 100, min: 20, max: 200, step: 5,
    level: 'technician', effects: [{ kind: 'springK', spring: 'damperSpring', perUnit: 0.01 }],
  },
  {
    id: 'keyLeads', part: 'keyLeads', control: 'lead', unit: 'g', baseline: 0, factory: 36.901, min: -20, max: 90, step: 1,
    measure: 'upweight', level: 'technician',
    effects: [{ kind: 'addMass', body: 'key', at: [0.17, 0.012], perUnit: 1e-3 }],
  },
  {
    id: 'hammerFriction', part: 'hammerShank', control: 'pin', unit: '%', baseline: 100, factory: 100, min: 0, max: 500, step: 10,
    level: 'technician', effects: [{ kind: 'jointFriction', body: 'hammer', perUnit: 0.01 }],
  },
  {
    id: 'voicing', part: 'hammerHead', control: 'needle', unit: '%', baseline: 100, factory: 100, min: 40, max: 220, step: 5,
    level: 'discovery', effects: [{ kind: 'contactStiffness', contact: 'strike', perUnit: 0.01 }],
  },
];

const TRG: Provenance = { source: 'steinwayTRG', confidence: 'published', note: 'upright regulation, quoted in Masoudi 2012 §4.2.3' };
const EST: Provenance = { source: 'design', confidence: 'estimated', note: 'typical upright touch weight; the measured damper spring makes this action heavier than a grand' };

export const uprightTargets: readonly MeasureTarget[] = [
  { id: 'keyDip', target: 10.5, min: 10.0, max: 11.0, unit: 'mm', prov: TRG },
  { id: 'blow', target: 48.0, min: 46.0, max: 50.0, unit: 'mm', prov: TRG },
  {
    id: 'lostMotion', target: 0.5, min: 0.2, max: 1.5, unit: 'mm',
    prov: { ...TRG, note: 'TRG: about 1 mm. Regulated to 0.5 mm: with 1 mm the simulated prototype geometry leaves too little travel for a 2 mm let-off at 10.5 mm dip' },
  },
  { id: 'letoff', target: 2.0, min: 1.5, max: 3.2, unit: 'mm', prov: TRG },
  { id: 'check', target: 15.0, min: 12.5, max: 17.5, unit: 'mm', prov: TRG },
  { id: 'damperLift', target: 50, min: 40, max: 60, unit: '%', prov: TRG },
  { id: 'downweight', target: 70, min: 55, max: 85, unit: 'g', prov: EST },
  { id: 'upweight', target: 22, min: 15, max: 32, unit: 'g', prov: EST },
];
