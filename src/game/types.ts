/** Направление: 0 - вверх, 1 - вправо, 2 - вниз, 3 - влево. */
export type Dir = 0 | 1 | 2 | 3;
export const DX: readonly number[] = [0, 1, 0, -1];
export const DY: readonly number[] = [-1, 0, 1, 0];

export type Team = 'player' | 'enemy';
export type TankClass = 'lt' | 'mt' | 'ht' | 'td';
export type Nation = 'ussr' | 'germany';

/** ББ, БП (подкалиберный), ОФ (фугасный), бетонобойный. */
export type ShellKind = 'ap' | 'apcr' | 'he' | 'cp';
export const SHELL_KINDS: readonly ShellKind[] = ['ap', 'apcr', 'he', 'cp'];

export type ConsumableKind = 'repair' | 'smoke' | 'adrenaline';
export const CONSUMABLE_KINDS: readonly ConsumableKind[] = ['repair', 'smoke', 'adrenaline'];

export type BonusKind = 'shield' | 'freeze' | 'bomb' | 'fortify' | 'repair' | 'life' | 'credits';
export const BONUS_KINDS: readonly BonusKind[] = [
  'shield',
  'freeze',
  'bomb',
  'fortify',
  'repair',
  'life',
  'credits',
];

export interface Armor {
  front: number;
  side: number;
  rear: number;
}

export interface TankVisual {
  nation: Nation;
  hull: 'light' | 'medium' | 'heavy' | 'td';
  turret: 'small' | 'round' | 'box' | 'big' | 'none';
  /** Длина ствола от центра танка. */
  barrelLen: number;
  barrelWidth: number;
  barrels: 1 | 2;
  muzzleBrake: boolean;
}

/** Итоговые боевые характеристики танка (мета считает их из модулей, бой только читает). */
export interface TankStats {
  hp: number;
  armor: Armor;
  damage: number;
  penetration: number;
  /** Перезарядка, секунды. */
  reload: number;
  /** Скорость снаряда, единиц в секунду. */
  shellSpeed: number;
  /** Скорость хода, единиц в секунду. */
  speed: number;
  barrels: 1 | 2;
  /** Количество спецснарядов; ББ бесконечны. */
  ammo: Partial<Record<ShellKind, number>>;
}

export interface TankSpec {
  /** Идентификатор машины из данных (t34, tiger1...). */
  id: string;
  tier: number;
  cls: TankClass;
  stats: TankStats;
  visual: TankVisual;
}

/** Команда игрока на один тик. */
export interface PlayerCommand {
  dir: Dir | null;
  fire: boolean;
  /** Выбрать снаряд. */
  shell?: ShellKind;
  /** Переключить на следующий доступный снаряд. */
  shellCycle?: 1 | -1;
  consumable?: ConsumableKind;
}

export const IDLE_COMMAND: PlayerCommand = { dir: null, fire: false };
