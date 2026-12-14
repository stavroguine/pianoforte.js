import type { ActionId, ActionSpec } from '../spec/types';
import { grandSpec } from './grand';
import { uprightSpec } from './upright';

export const ACTIONS: Readonly<Record<ActionId, ActionSpec>> = { grand: grandSpec, upright: uprightSpec };

export function actionSpec(id: ActionId): ActionSpec {
  return ACTIONS[id];
}
