import type { ActionId } from '../spec/types';
import type { ActionVisual } from '../spec/visual';
import { grandVisual } from './grand/visual';
import { uprightVisual } from './upright/visual';

export const ACTION_VISUALS: Readonly<Record<ActionId, ActionVisual>> = { grand: grandVisual, upright: uprightVisual };
