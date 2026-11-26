import { CONSUMABLE_KINDS, type ConsumableKind } from '../game/types';
import { EQUIPMENT, type EquipmentId } from './data/equipment';
import { STARTER_TANKS, TANKS_BY_ID } from './data/tanks';
import { emptyCrew, stockConfig, type TankConfig } from './loadout';

export const SCHEMA_VERSION = 1;

export interface OwnedTank {
  config: TankConfig;
  /** Расходники, которые берутся в бой. */
  consumables: Record<ConsumableKind, number>;
  /** Опыт экипажа. */
  crewXp: number;
  battles: number;
  victories: number;
}

export interface CustomMap {
  id: string;
  name: string;
  /** 26 строк по 26 символов. */
  rows: string[];
  updatedAt: number;
}

export interface LifetimeStats {
  battles: number;
  victories: number;
  kills: number;
  damage: number;
  shots: number;
  hits: number;
  basesLost: number;
  bonuses: number;
  maxKillsInBattle: number;
}

export interface Profile {
  schemaVersion: number;
  updatedAt: number;
  deviceId: string;
  credits: number;
  /** Премиум-валюта: заготовка, в интерфейсе не используется. */
  gold: number;
  freeXp: number;
  currentTank: string;
  tanks: Record<string, OwnedTank>;
  /** Исследованные машины (в том числе проданные или ещё не купленные). */
  researched: string[];
  /** Опыт на каждой машине. */
  tankXp: Record<string, number>;
  /** Исследованные модули (стоковые считаются исследованными всегда). */
  modules: string[];
  /** Купленные модули. */
  ownedModules: string[];
  /** Оборудование на складе (не установленное). */
  equipmentStock: Record<EquipmentId, number>;
  campaign: { stars: Record<string, number> };
  survivalBest: number;
  achievements: string[];
  stats: LifetimeStats;
  customMaps: CustomMap[];
}

export function emptyConsumables(): Record<ConsumableKind, number> {
  const r = {} as Record<ConsumableKind, number>;
  for (const k of CONSUMABLE_KINDS) r[k] = 0;
  return r;
}

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

export function newOwnedTank(tankId: string): OwnedTank {
  const tank = TANKS_BY_ID.get(tankId);
  if (!tank) throw new Error(`Unknown tank ${tankId}`);
  const consumables = emptyConsumables();
  consumables.repair = 1;
  return { config: stockConfig(tank), consumables, crewXp: 0, battles: 0, victories: 0 };
}

export function newProfile(): Profile {
  const tanks: Record<string, OwnedTank> = {};
  for (const id of STARTER_TANKS) tanks[id] = newOwnedTank(id);
  const equipmentStock = {} as Record<EquipmentId, number>;
  for (const e of EQUIPMENT) equipmentStock[e.id] = 0;
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Date.now(),
    deviceId: randomId(),
    credits: 2500,
    gold: 0,
    freeXp: 0,
    currentTank: STARTER_TANKS[0] as string,
    tanks,
    researched: [...STARTER_TANKS],
    tankXp: {},
    modules: [],
    ownedModules: [],
    equipmentStock,
    campaign: { stars: {} },
    survivalBest: 0,
    achievements: [],
    stats: {
      battles: 0,
      victories: 0,
      kills: 0,
      damage: 0,
      shots: 0,
      hits: 0,
      basesLost: 0,
      bonuses: 0,
      maxKillsInBattle: 0,
    },
    customMaps: [],
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Приводит сохранение к текущей схеме: мигрирует старые версии и чинит повреждённые поля.
 * Бросает ошибку, если данные совсем не похожи на сохранение.
 */
export function migrateProfile(raw: unknown): Profile {
  if (!isObject(raw) || typeof raw.schemaVersion !== 'number') {
    throw new Error('Not a save file');
  }
  if (raw.schemaVersion > SCHEMA_VERSION) {
    throw new Error('Save file is from a newer version');
  }
  // Миграции по версиям добавляются здесь: if (v === 1) { ...; v = 2 }.
  const base = newProfile();
  const p = { ...base, ...raw } as Profile;
  p.schemaVersion = SCHEMA_VERSION;
  p.campaign = {
    stars:
      isObject(raw.campaign) && isObject(raw.campaign.stars)
        ? (raw.campaign.stars as Record<string, number>)
        : {},
  };
  p.stats = {
    ...base.stats,
    ...(isObject(raw.stats) ? (raw.stats as Partial<LifetimeStats>) : {}),
  };
  p.equipmentStock = {
    ...base.equipmentStock,
    ...(isObject(raw.equipmentStock) ? raw.equipmentStock : {}),
  } as Record<EquipmentId, number>;
  for (const key of ['researched', 'modules', 'ownedModules', 'achievements'] as const) {
    if (!Array.isArray(p[key])) p[key] = [...base[key]];
  }
  if (!Array.isArray(p.customMaps)) p.customMaps = [];
  if (!isObject(p.tankXp)) p.tankXp = {};
  // Танки: только известные, недостающие поля - по умолчанию.
  const tanks: Record<string, OwnedTank> = {};
  if (isObject(raw.tanks)) {
    for (const [id, value] of Object.entries(raw.tanks)) {
      if (!TANKS_BY_ID.has(id) || !isObject(value)) continue;
      const fresh = newOwnedTank(id);
      const v = value as Partial<OwnedTank>;
      tanks[id] = {
        ...fresh,
        ...v,
        config: {
          ...fresh.config,
          ...(isObject(v.config) ? v.config : {}),
          crew: {
            ...emptyCrew(),
            ...(isObject(v.config) && isObject(v.config.crew) ? v.config.crew : {}),
          },
        },
        consumables: { ...fresh.consumables, ...(isObject(v.consumables) ? v.consumables : {}) },
      };
    }
  }
  if (Object.keys(tanks).length === 0) {
    for (const id of STARTER_TANKS) tanks[id] = newOwnedTank(id);
  }
  p.tanks = tanks;
  if (!p.tanks[p.currentTank]) p.currentTank = Object.keys(tanks)[0] as string;
  for (const k of ['credits', 'gold', 'freeXp', 'survivalBest'] as const) {
    if (typeof p[k] !== 'number' || !Number.isFinite(p[k])) p[k] = base[k];
  }
  return p;
}
