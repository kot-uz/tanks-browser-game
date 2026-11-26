import type { Armor, Nation, TankClass, TankVisual } from '../../game/types';

export interface Localized {
  ru: string;
  en: string;
}

export type ModuleType = 'gun' | 'turret' | 'engine' | 'suspension';
export const MODULE_TYPES: readonly ModuleType[] = ['gun', 'turret', 'engine', 'suspension'];

interface ModuleBase {
  id: string;
  type: ModuleType;
  tankId: string;
  /** 0 - стоковый, дальше - исследуемые. */
  level: number;
  name: Localized;
  xp: number;
  price: number;
}

export interface GunModule extends ModuleBase {
  type: 'gun';
  caliber: number;
  damage: number;
  penetration: number;
  reload: number;
  shellSpeed: number;
  barrels: 1 | 2;
  muzzleBrake: boolean;
  /** Ёмкость спецснарядов. */
  ammoCapacity: { apcr: number; he: number; cp: number };
}

export interface TurretModule extends ModuleBase {
  type: 'turret';
  hp: number;
  armor: Armor;
  style: TankVisual['turret'];
}

export interface EngineModule extends ModuleBase {
  type: 'engine';
  power: number;
  speedMul: number;
}

export interface SuspensionModule extends ModuleBase {
  type: 'suspension';
  hp: number;
  speedMul: number;
}

export type TankModule = GunModule | TurretModule | EngineModule | SuspensionModule;

export interface TankParent {
  tank: string;
  /** Какой топовый модуль родителя открывает эту машину. */
  via: ModuleType;
}

export interface TankData {
  id: string;
  name: Localized;
  nation: Nation;
  cls: TankClass;
  tier: number;
  price: number;
  /** Опыт на исследование машины. */
  xp: number;
  parents: TankParent[];
  /** Ряд в дереве исследований. */
  row: number;
  hull: { hp: number; armor: Armor; speed: number; style: TankVisual['hull'] };
  guns: GunModule[];
  turrets: TurretModule[];
  engines: EngineModule[];
  suspensions: SuspensionModule[];
  description: Localized;
  premium: boolean;
}
