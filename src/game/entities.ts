import type { BonusKind, ConsumableKind, Dir, ShellKind, TankSpec, Team } from './types';

export interface AiState {
  /** 0 - простой, 1 - идёт к штабу, 2 - охотится на игрока. */
  level: 0 | 1 | 2;
  thinkLeft: number;
  fireLeft: number;
  blocked: boolean;
  wantDir: Dir;
}

export interface Tank {
  id: number;
  team: Team;
  /** Индекс игрока (0, 1) для танков игроков. */
  playerIndex: number;
  spec: TankSpec;
  x: number;
  y: number;
  /** Позиция на прошлом тике (для интерполяции рендера). */
  px: number;
  py: number;
  dir: Dir;
  moving: boolean;
  hp: number;
  reloadLeft: number;
  ammo: Record<ShellKind, number>;
  shell: ShellKind;
  shieldLeft: number;
  /** Пока > 0, танк появляется: неуязвим и неактивен. */
  spawnLeft: number;
  slideLeft: number;
  adrenalineLeft: number;
  smokeLeft: number;
  /** Пройденный путь (для анимации гусениц). */
  track: number;
  carriesBonus: boolean;
  alive: boolean;
  ai: AiState | null;
}

export interface Shell {
  id: number;
  ownerId: number;
  team: Team;
  playerIndex: number;
  x: number;
  y: number;
  px: number;
  py: number;
  dir: Dir;
  speed: number;
  damage: number;
  penetration: number;
  kind: ShellKind;
  alive: boolean;
}

export interface Bonus {
  id: number;
  kind: BonusKind;
  x: number;
  y: number;
  lifeLeft: number;
}

export type HitSide = 'front' | 'side' | 'rear';

export type GameEvent =
  | { type: 'shot'; x: number; y: number; dir: Dir; team: Team; kind: ShellKind; tankId: number }
  | {
      type: 'hit';
      targetId: number;
      x: number;
      y: number;
      team: Team;
      penetrated: boolean;
      damage: number;
      side: HitSide;
      byPlayer: boolean;
    }
  | { type: 'blocked'; x: number; y: number }
  | { type: 'tankDestroyed'; x: number; y: number; team: Team; specId: string; tier: number }
  | { type: 'terrain'; x: number; y: number; material: 'brick' | 'steel'; destroyed: boolean }
  | { type: 'shellClash'; x: number; y: number }
  | { type: 'baseDestroyed'; x: number; y: number }
  | { type: 'bonusSpawn'; kind: BonusKind; x: number; y: number }
  | { type: 'bonusPickup'; kind: BonusKind; x: number; y: number; playerIndex: number }
  | { type: 'spawn'; x: number; y: number; team: Team }
  | { type: 'consumable'; kind: ConsumableKind; playerIndex: number; x: number; y: number }
  | { type: 'shellSwitch'; kind: ShellKind; playerIndex: number }
  | { type: 'victory' }
  | { type: 'defeat'; reason: 'base' | 'lives' };
