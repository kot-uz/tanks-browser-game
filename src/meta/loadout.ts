import type { ShellKind, TankSpec, TankStats } from '../game/types';
import { EQUIPMENT_SLOTS, type EquipmentId } from './data/equipment';
import type { GunModule, TankData } from './data/types';

export type CrewSkill = 'loader' | 'driver' | 'gunner' | 'commander';
export const CREW_SKILLS: readonly CrewSkill[] = ['commander', 'gunner', 'driver', 'loader'];
/** Максимальный уровень навыка экипажа. */
export const CREW_MAX_LEVEL = 5;

export interface TankConfig {
  /** Индексы установленных модулей. */
  gun: number;
  turret: number;
  engine: number;
  suspension: number;
  equipment: (EquipmentId | null)[];
  /** Сколько спецснарядов брать в бой. */
  ammo: { apcr: number; he: number; cp: number };
  crew: Record<CrewSkill, number>;
}

export function emptyCrew(): Record<CrewSkill, number> {
  return { commander: 0, gunner: 0, driver: 0, loader: 0 };
}

export function stockConfig(tank: TankData): TankConfig {
  const gun = tank.guns[0] as GunModule;
  return {
    gun: 0,
    turret: 0,
    engine: 0,
    suspension: 0,
    equipment: new Array(EQUIPMENT_SLOTS).fill(null),
    ammo: {
      apcr: Math.floor(gun.ammoCapacity.apcr / 2),
      he: Math.floor(gun.ammoCapacity.he / 2),
      cp: 0,
    },
    crew: emptyCrew(),
  };
}

export function topConfig(tank: TankData): TankConfig {
  return {
    ...stockConfig(tank),
    gun: tank.guns.length - 1,
    turret: tank.turrets.length - 1,
    engine: tank.engines.length - 1,
    suspension: tank.suspensions.length - 1,
  };
}

function clampIndex(i: number, len: number): number {
  return Math.max(0, Math.min(len - 1, Math.floor(i)));
}

export function installedGun(tank: TankData, cfg: TankConfig): GunModule {
  return tank.guns[clampIndex(cfg.gun, tank.guns.length)] as GunModule;
}

/** Итоговые характеристики: корпус + модули + оборудование + экипаж. */
export function computeStats(tank: TankData, cfg: TankConfig): TankStats {
  const gun = installedGun(tank, cfg);
  const turret = tank.turrets[clampIndex(cfg.turret, tank.turrets.length)]!;
  const engine = tank.engines[clampIndex(cfg.engine, tank.engines.length)]!;
  const susp = tank.suspensions[clampIndex(cfg.suspension, tank.suspensions.length)]!;
  const eq = new Set(cfg.equipment.filter((e): e is EquipmentId => e !== null));
  const crew = cfg.crew;
  const skill = (s: CrewSkill) => Math.min(CREW_MAX_LEVEL, Math.max(0, crew[s] ?? 0)) * 0.02;

  let hp = tank.hull.hp + turret.hp + susp.hp;
  if (eq.has('reinforced')) hp *= 1.08;
  hp *= 1 + skill('commander');

  const sideMul = eq.has('plates') ? 1.2 : 1;
  const armor = {
    front: tank.hull.armor.front + turret.armor.front,
    side: Math.round((tank.hull.armor.side + turret.armor.side) * sideMul),
    rear: Math.round(tank.hull.armor.rear * sideMul),
  };

  let speed = tank.hull.speed * engine.speedMul * susp.speedMul;
  if (eq.has('turbo')) speed *= 1.08;
  speed *= 1 + skill('driver');

  let reload = gun.reload;
  if (eq.has('rammer')) reload *= 0.9;
  reload *= 1 - skill('loader');

  let shellSpeed = gun.shellSpeed;
  if (eq.has('stabilizer')) shellSpeed *= 1.15;
  shellSpeed *= 1 + skill('gunner');

  const ammo: Partial<Record<ShellKind, number>> = {
    apcr: Math.min(cfg.ammo.apcr, gun.ammoCapacity.apcr),
    he: Math.min(cfg.ammo.he, gun.ammoCapacity.he),
    cp: Math.min(cfg.ammo.cp, gun.ammoCapacity.cp),
  };

  return {
    hp: Math.round(hp),
    armor,
    damage: gun.damage,
    penetration: gun.penetration,
    reload: Math.round(reload * 1000) / 1000,
    shellSpeed: Math.round(shellSpeed),
    speed: Math.round(speed * 10) / 10,
    barrels: gun.barrels,
    ammo,
  };
}

export function buildSpec(tank: TankData, cfg: TankConfig): TankSpec {
  const gun = installedGun(tank, cfg);
  const turret = tank.turrets[clampIndex(cfg.turret, tank.turrets.length)]!;
  return {
    id: tank.id,
    tier: tank.tier,
    cls: tank.cls,
    stats: computeStats(tank, cfg),
    visual: {
      nation: tank.nation,
      hull: tank.hull.style,
      turret: turret.style,
      barrelLen: Math.min(14.5, 6.5 + gun.caliber / 16),
      barrelWidth: Math.min(2.4, 0.9 + gun.caliber / 70),
      barrels: gun.barrels,
      muzzleBrake: gun.muzzleBrake,
    },
  };
}

/** Спецификация врага: без спецснарядов, сток или топ. */
export function enemySpec(tank: TankData, top: boolean): TankSpec {
  const cfg = top ? topConfig(tank) : stockConfig(tank);
  cfg.ammo = { apcr: 0, he: 0, cp: 0 };
  return buildSpec(tank, cfg);
}
