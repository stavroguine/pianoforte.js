/** Grand action, modelled after a Steinway Model B; dynamics measured on a Boston GP grand action. */
import type { ActionSpec } from '../../spec/types';
import { grandStrings } from '../strings';
import { grandBodies, grandGround } from './bodies';
import { grandContacts, grandSprings } from './contacts';
import { grandRegulation, grandTargets } from './regulation';

export const grandSpec: ActionSpec = {
  id: 'grand',
  instrument: 'Steinway & Sons Model B (211 cm)',
  measuredOn: 'Boston GP grand action (Steinway design), Hirschkorn 2004',
  bodies: grandBodies,
  ground: grandGround,
  contacts: grandContacts,
  springs: grandSprings,
  regulation: grandRegulation,
  targets: grandTargets,
  strings: grandStrings,
  unaCordaShift: 0.003,
  landmarks: {
    fingerPoint: { body: 'key', feature: 'finger' },
    keyFront: { body: 'key', feature: 'finger' },
    hammerCrown: { body: 'hammer', feature: 'crown' },
    string: { body: 'ground', feature: 'string' },
    strikeDir: [0, 1],
    key: 'key',
    hammer: 'hammer',
    jack: 'jack',
    damper: 'damper',
    sustainFeature: { body: 'ground', feature: 'damperTray' },
    sustainTravel: [0, 0.009],
    softFeature: null,
    softTravel: [0, 0],
  },
};
