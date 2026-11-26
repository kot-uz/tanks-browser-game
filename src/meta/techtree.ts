import { CONSUMABLE_KINDS, type ConsumableKind } from '../game/types';
import { EQUIPMENT_BY_ID, EQUIPMENT_SLOTS, type EquipmentId } from './data/equipment';
import { CONSUMABLE_MAX } from './data/shop';
import { TANKS_BY_ID, getTank } from './data/tanks';
import type { ModuleType, TankData, TankModule } from './data/types';
import { CREW_MAX_LEVEL, CREW_SKILLS, installedGun, type CrewSkill } from './loadout';
import { newOwnedTank, type Profile } from './profile';

export type ActionError =
  'notEnoughXp' | 'notEnoughCredits' | 'locked' | 'notOwned' | 'already' | 'invalid';

export type ActionResult = { ok: true } | { ok: false; error: ActionError };

const OK: ActionResult = { ok: true };
const fail = (error: ActionError): ActionResult => ({ ok: false, error });

export function modulesOf(tank: TankData, type: ModuleType): readonly TankModule[] {
  switch (type) {
    case 'gun':
      return tank.guns;
    case 'turret':
      return tank.turrets;
    case 'engine':
      return tank.engines;
    case 'suspension':
      return tank.suspensions;
  }
}

export function installedIndex(p: Profile, tankId: string, type: ModuleType): number {
  return p.tanks[tankId]?.config[type] ?? 0;
}

export function isModuleResearched(p: Profile, m: TankModule): boolean {
  return m.level === 0 || p.modules.includes(m.id);
}

export function isModuleOwned(p: Profile, m: TankModule): boolean {
  return m.level === 0 || p.ownedModules.includes(m.id);
}

/** Модуль можно исследовать, если предыдущий того же типа исследован. */
export function canResearchModuleOrder(p: Profile, tank: TankData, m: TankModule): boolean {
  if (m.level === 0) return true;
  const prev = modulesOf(tank, m.type)[m.level - 1];
  return !!prev && isModuleResearched(p, prev);
}

export function availableXp(p: Profile, tankId: string): { tank: number; free: number } {
  return { tank: p.tankXp[tankId] ?? 0, free: p.freeXp };
}

/** Списывает опыт: сначала опыт машин-источников, затем свободный. */
function spendXp(p: Profile, sources: readonly string[], cost: number): boolean {
  const total = sources.reduce((s, id) => s + (p.tankXp[id] ?? 0), 0) + p.freeXp;
  if (total < cost) return false;
  let left = cost;
  for (const id of sources) {
    const have = p.tankXp[id] ?? 0;
    const take = Math.min(have, left);
    p.tankXp[id] = have - take;
    left -= take;
    if (left <= 0) break;
  }
  p.freeXp -= left;
  return true;
}

export function researchModule(p: Profile, tankId: string, moduleId: string): ActionResult {
  const tank = TANKS_BY_ID.get(tankId);
  if (!tank || !p.tanks[tankId]) return fail('notOwned');
  const m = allModules(tank).find((x) => x.id === moduleId);
  if (!m) return fail('invalid');
  if (isModuleResearched(p, m)) return fail('already');
  if (!canResearchModuleOrder(p, tank, m)) return fail('locked');
  if (!spendXp(p, [tankId], m.xp)) return fail('notEnoughXp');
  p.modules.push(m.id);
  return OK;
}

export function allModules(tank: TankData): TankModule[] {
  return [...tank.guns, ...tank.turrets, ...tank.engines, ...tank.suspensions];
}

/** Купить (если нужно) и установить модуль. */
export function mountModule(p: Profile, tankId: string, moduleId: string): ActionResult {
  const tank = TANKS_BY_ID.get(tankId);
  const owned = p.tanks[tankId];
  if (!tank || !owned) return fail('notOwned');
  const m = allModules(tank).find((x) => x.id === moduleId);
  if (!m) return fail('invalid');
  if (!isModuleResearched(p, m)) return fail('locked');
  if (!isModuleOwned(p, m)) {
    if (p.credits < m.price) return fail('notEnoughCredits');
    p.credits -= m.price;
    p.ownedModules.push(m.id);
  }
  owned.config[m.type] = m.level;
  if (m.type === 'gun') clampAmmo(p, tankId);
  return OK;
}

function clampAmmo(p: Profile, tankId: string): void {
  const owned = p.tanks[tankId];
  if (!owned) return;
  const gun = installedGun(getTank(tankId), owned.config);
  const a = owned.config.ammo;
  a.apcr = Math.min(a.apcr, gun.ammoCapacity.apcr);
  a.he = Math.min(a.he, gun.ammoCapacity.he);
  a.cp = Math.min(a.cp, gun.ammoCapacity.cp);
}

// ---------- Машины ----------

export type TankState = 'owned' | 'researched' | 'available' | 'locked';

/** Родители, через которых машину можно исследовать прямо сейчас. */
export function unlockingParents(p: Profile, tank: TankData): string[] {
  return tank.parents
    .filter((par) => {
      if (!p.researched.includes(par.tank)) return false;
      const parent = TANKS_BY_ID.get(par.tank);
      if (!parent) return false;
      const mods = modulesOf(parent, par.via);
      const top = mods[mods.length - 1];
      return !!top && isModuleResearched(p, top);
    })
    .map((par) => par.tank);
}

export function tankState(p: Profile, tank: TankData): TankState {
  if (p.tanks[tank.id]) return 'owned';
  if (p.researched.includes(tank.id)) return 'researched';
  if (tank.parents.length === 0 || unlockingParents(p, tank).length > 0) return 'available';
  return 'locked';
}

/** Сколько опыта доступно для исследования машины (опыт родителей + свободный). */
export function xpForTank(p: Profile, tank: TankData): number {
  return unlockingParents(p, tank).reduce((s, id) => s + (p.tankXp[id] ?? 0), 0) + p.freeXp;
}

export function researchTank(p: Profile, tankId: string): ActionResult {
  const tank = TANKS_BY_ID.get(tankId);
  if (!tank) return fail('invalid');
  const state = tankState(p, tank);
  if (state === 'owned' || state === 'researched') return fail('already');
  if (state === 'locked') return fail('locked');
  if (!spendXp(p, unlockingParents(p, tank), tank.xp)) return fail('notEnoughXp');
  p.researched.push(tank.id);
  return OK;
}

export function buyTank(p: Profile, tankId: string): ActionResult {
  const tank = TANKS_BY_ID.get(tankId);
  if (!tank) return fail('invalid');
  if (p.tanks[tankId]) return fail('already');
  if (!p.researched.includes(tankId)) return fail('locked');
  if (p.credits < tank.price) return fail('notEnoughCredits');
  p.credits -= tank.price;
  p.tanks[tankId] = newOwnedTank(tankId);
  return OK;
}

export function selectTank(p: Profile, tankId: string): ActionResult {
  if (!p.tanks[tankId]) return fail('notOwned');
  p.currentTank = tankId;
  return OK;
}

// ---------- Оборудование, боекомплект, расходники ----------

export function buyEquipment(p: Profile, id: EquipmentId): ActionResult {
  const e = EQUIPMENT_BY_ID.get(id);
  if (!e) return fail('invalid');
  if (p.credits < e.price) return fail('notEnoughCredits');
  p.credits -= e.price;
  p.equipmentStock[id] = (p.equipmentStock[id] ?? 0) + 1;
  return OK;
}

export function mountEquipment(
  p: Profile,
  tankId: string,
  slot: number,
  id: EquipmentId | null,
): ActionResult {
  const owned = p.tanks[tankId];
  if (!owned) return fail('notOwned');
  if (slot < 0 || slot >= EQUIPMENT_SLOTS) return fail('invalid');
  const eq = owned.config.equipment;
  if (id !== null) {
    if (eq.includes(id)) return fail('already');
    if ((p.equipmentStock[id] ?? 0) <= 0) {
      const r = buyEquipment(p, id);
      if (!r.ok) return r;
    }
    p.equipmentStock[id]--;
  }
  const prev = eq[slot] ?? null;
  if (prev) p.equipmentStock[prev] = (p.equipmentStock[prev] ?? 0) + 1;
  eq[slot] = id;
  return OK;
}

export function setAmmo(
  p: Profile,
  tankId: string,
  kind: 'apcr' | 'he' | 'cp',
  count: number,
): ActionResult {
  const owned = p.tanks[tankId];
  if (!owned) return fail('notOwned');
  const gun = installedGun(getTank(tankId), owned.config);
  owned.config.ammo[kind] = Math.max(0, Math.min(gun.ammoCapacity[kind], Math.floor(count)));
  return OK;
}

export function setConsumable(
  p: Profile,
  tankId: string,
  kind: ConsumableKind,
  count: number,
): ActionResult {
  const owned = p.tanks[tankId];
  if (!owned || !CONSUMABLE_KINDS.includes(kind)) return fail('notOwned');
  owned.consumables[kind] = Math.max(0, Math.min(CONSUMABLE_MAX, Math.floor(count)));
  return OK;
}

// ---------- Экипаж ----------

export function crewXpPerPoint(tier: number): number {
  return 250 * tier;
}

export function crewPoints(
  p: Profile,
  tankId: string,
): { total: number; spent: number; free: number } {
  const owned = p.tanks[tankId];
  if (!owned) return { total: 0, spent: 0, free: 0 };
  const tier = getTank(tankId).tier;
  const total = Math.floor(owned.crewXp / crewXpPerPoint(tier));
  const spent = CREW_SKILLS.reduce((s, k) => s + (owned.config.crew[k] ?? 0), 0);
  return { total, spent, free: Math.max(0, total - spent) };
}

export function trainCrew(p: Profile, tankId: string, skill: CrewSkill): ActionResult {
  const owned = p.tanks[tankId];
  if (!owned) return fail('notOwned');
  if ((owned.config.crew[skill] ?? 0) >= CREW_MAX_LEVEL) return fail('already');
  if (crewPoints(p, tankId).free <= 0) return fail('notEnoughXp');
  owned.config.crew[skill] = (owned.config.crew[skill] ?? 0) + 1;
  return OK;
}
