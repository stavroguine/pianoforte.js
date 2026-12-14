/** Upright action, modelled after a Yamaha U1 (121 cm); dynamics measured on a prototype vertical action (Masoudi 2012). */
import type { ActionSpec } from '../../spec/types';
import { uprightStrings } from '../strings';
import { uprightBodies, uprightGround } from './bodies';
import { uprightContacts, uprightSprings } from './contacts';
import { uprightRegulation, uprightTargets } from './regulation';

export const uprightSpec: ActionSpec = {
  id: 'upright',
  instrument: 'Yamaha U1 (121 cm)',
  measuredOn: 'prototype vertical action, Masoudi 2012 (University of Waterloo)',
  bodies: uprightBodies,
  ground: uprightGround,
  contacts: uprightContacts,
  springs: uprightSprings,
  regulation: uprightRegulation,
  targets: uprightTargets,
  strings: uprightStrings,
  unaCordaShift: 0,
  landmarks: {
    fingerPoint: { body: 'key', feature: 'finger' },
    keyFront: { body: 'key', feature: 'finger' },
    hammerCrown: { body: 'hammer', feature: 'crown' },
    string: { body: 'ground', feature: 'string' },
    strikeDir: [-0.9999, -0.0106],
    key: 'key',
    hammer: 'hammer',
    jack: 'jack',
    damper: 'damper',
    sustainFeature: { body: 'ground', feature: 'sustainRod' },
    sustainTravel: [-0.007, 0],
    softFeature: { body: 'ground', feature: 'restRail' },
    softTravel: [-0.012, 0],
  },
};
