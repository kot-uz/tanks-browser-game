import type { EnemyEntry } from '../game/battle';
import { Rng, hashSeed } from '../game/rng';
import type { Nation, TankClass } from '../game/types';
import { TANKS } from '../meta/data/tanks';
import type { Localized } from '../meta/data/types';
import { enemySpec } from '../meta/loadout';
import { generateMap, handmadeMap, type MapTheme } from './maps';

export const FRONTS: readonly { theme: MapTheme; name: Localized }[] = [
  { theme: 'training', name: { ru: 'Учебный полигон', en: 'Training Ground' } },
  { theme: 'border', name: { ru: 'Приграничье', en: 'Borderlands' } },
  { theme: 'steppe', name: { ru: 'Степи', en: 'Steppes' } },
  { theme: 'winter', name: { ru: 'Зимний фронт', en: 'Winter Front' } },
  { theme: 'river', name: { ru: 'Переправа', en: 'River Crossing' } },
  { theme: 'city', name: { ru: 'Город', en: 'City' } },
];

export const LEVELS_PER_FRONT = 6;
export const LEVEL_COUNT = FRONTS.length * LEVELS_PER_FRONT;
export const MAX_TIER = 6;

export interface LevelInfo {
  /** Номер уровня с 1. */
  n: number;
  front: number;
  index: number;
  theme: MapTheme;
  recommendedTier: number;
  enemyCount: number;
  maxOnField: number;
  spawnInterval: number;
  bonusEvery: number;
  /** Веса уровней врагов. */
  tierWeights: [number, number][];
  topChance: number;
  aiWeights: [number, number, number];
}

export function levelInfo(n: number): LevelInfo {
  const front = Math.ceil(n / LEVELS_PER_FRONT);
  const index = n - (front - 1) * LEVELS_PER_FRONT;
  const t = Math.min(MAX_TIER, front);
  const clampT = (v: number) => Math.max(1, Math.min(MAX_TIER, v));
  let tierWeights: [number, number][];
  if (index <= 2)
    tierWeights = [
      [clampT(t - 1), 0.4],
      [t, 0.6],
    ];
  else if (index <= 5)
    tierWeights = [
      [t, 0.8],
      [clampT(t + 1), 0.2],
    ];
  else
    tierWeights = [
      [t, 0.5],
      [clampT(t + 1), 0.5],
    ];
  return {
    n,
    front,
    index,
    theme: FRONTS[front - 1]?.theme ?? 'city',
    recommendedTier: t,
    enemyCount: 14 + index + Math.floor(front / 2),
    maxOnField: index === 6 ? 5 : 4,
    spawnInterval: Math.max(1.6, 3.1 - index * 0.15 - front * 0.1),
    bonusEvery: 7,
    tierWeights,
    topChance: (index - 1) / 7 + (front - 1) * 0.04,
    aiWeights: [
      Math.max(0.5, 5 - front - index * 0.4),
      3 + front * 0.3,
      0.5 + front * 0.4 + index * 0.25,
    ],
  };
}

export function levelMap(n: number): Uint8Array {
  return handmadeMap(n) ?? generateMap(hashSeed(`level-${n}`), levelInfo(n).theme);
}

const CLASS_WEIGHTS: Record<TankClass, number> = { lt: 3, mt: 4, ht: 1.6, td: 1.6 };

export function enemyNationFor(player: Nation): Nation {
  return player === 'ussr' ? 'germany' : 'ussr';
}

/** Список врагов уровня (детерминированный). */
export function levelEnemies(info: LevelInfo, nation: Nation, seed: number): EnemyEntry[] {
  const rng = new Rng(seed);
  const entries: EnemyEntry[] = [];
  for (let i = 0; i < info.enemyCount; i++) {
    const tier = rng.weighted(
      info.tierWeights.map(([tr]) => tr),
      info.tierWeights.map(([, w]) => w),
    );
    const pool = TANKS.filter((t) => t.nation === nation && t.tier === tier);
    const any = pool.length > 0 ? pool : TANKS.filter((t) => t.tier === tier);
    const tank = rng.weighted(
      any,
      any.map((t) => CLASS_WEIGHTS[t.cls]),
    );
    const ai = rng.weighted<0 | 1 | 2>([0, 1, 2], info.aiWeights);
    entries.push({ spec: enemySpec(tank, rng.chance(info.topChance)), ai });
  }
  return entries;
}
