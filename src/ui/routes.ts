import type { Nation } from '../game/types';
import type { BattleSummary } from '../meta/after-battle';
import type { Launch } from '../meta/launch';

export type Route =
  | { name: 'menu' }
  | { name: 'campaign' }
  | { name: 'hangar' }
  | { name: 'tree'; nation?: Nation }
  | { name: 'settings' }
  | { name: 'survival' }
  | { name: 'coop' }
  | { name: 'editor' }
  | { name: 'achievements' }
  | { name: 'battle'; launch: Launch }
  | { name: 'results'; summary: BattleSummary };

export type Navigate = (route: Route) => void;
