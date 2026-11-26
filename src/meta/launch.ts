import {
  Battle,
  queueSource,
  type EnemyEntry,
  type EnemySource,
  type PlayerSetup,
} from '../game/battle';
import { parseMap, prepareMap } from '../game/map';
import { Rng, hashSeed } from '../game/rng';
import type { Nation, TankClass } from '../game/types';
import {
  FRONTS,
  MAX_TIER,
  enemyNationFor,
  levelEnemies,
  levelInfo,
  levelMap,
} from '../levels/campaign';
import { generateMap } from '../levels/maps';
import { TANKS, getTank } from './data/tanks';
import type { BattleMode } from './economy';
import { buildSpec, enemySpec } from './loadout';
import type { CustomMap, Profile } from './profile';

export interface Launch {
  mode: BattleMode;
  /** Номер уровня кампании. */
  level?: number;
  customMap?: CustomMap;
  /** Танки игроков (1 или 2 для кооператива). */
  tanks: string[];
}

export const ENEMY_HP_MUL = 0.55;
export const ENEMY_DAMAGE_MUL = 0.7;

function playerSetup(profile: Profile, tankId: string): PlayerSetup {
  const owned = profile.tanks[tankId];
  if (!owned) throw new Error(`Tank ${tankId} is not owned`);
  return { spec: buildSpec(getTank(tankId), owned.config), consumables: { ...owned.consumables } };
}

const CLASS_WEIGHTS: Record<TankClass, number> = { lt: 3, mt: 4, ht: 1.5, td: 1.5 };

/** Бесконечные волны: каждые 10 врагов - новая волна, уровень врагов растёт. */
export function survivalSource(playerTier: number, nation: Nation): EnemySource {
  let produced = 0;
  const waveSize = 10;
  return {
    total: null,
    wave: () => 1 + Math.floor(Math.max(0, produced - 1) / waveSize),
    next(rng: Rng): EnemyEntry {
      const wave = 1 + Math.floor(produced / waveSize);
      produced++;
      const base = Math.max(1, playerTier - 1) + Math.floor((wave - 1) / 3);
      const tier = Math.max(1, Math.min(MAX_TIER, base + (rng.chance(0.25) ? 1 : 0)));
      const pool = TANKS.filter((t) => t.nation === nation && t.tier === tier);
      const tank = rng.weighted(
        pool,
        pool.map((t) => CLASS_WEIGHTS[t.cls]),
      );
      const ai = rng.weighted<0 | 1 | 2>(
        [0, 1, 2],
        [Math.max(0.3, 4 - wave * 0.4), 3, 1 + wave * 0.3],
      );
      return { spec: enemySpec(tank, rng.chance(Math.min(0.9, 0.2 + wave * 0.07))), ai };
    },
  };
}

export function battleTitleTier(profile: Profile, launch: Launch): number {
  if (launch.mode === 'campaign' && launch.level) return levelInfo(launch.level).recommendedTier;
  return getTank(launch.tanks[0] ?? profile.currentTank).tier;
}

export function createBattle(profile: Profile, launch: Launch, seed: number): Battle {
  const players = launch.tanks.map((id) => playerSetup(profile, id));
  const lead = getTank(launch.tanks[0] as string);
  const enemyNation = enemyNationFor(lead.nation);
  const coop = players.length > 1;
  if (launch.mode === 'campaign' && launch.level) {
    const info = levelInfo(launch.level);
    const enemies = levelEnemies(info, enemyNation, hashSeed(`enemies-${launch.level}`));
    // В кооперативе врагов больше.
    const list = coop ? [...enemies, ...enemies.slice(0, Math.ceil(enemies.length / 2))] : enemies;
    return new Battle({
      seed,
      map: levelMap(launch.level),
      players,
      lives: 3,
      enemies: queueSource(list),
      maxEnemiesOnField: info.maxOnField + (coop ? 1 : 0),
      spawnInterval: info.spawnInterval,
      bonusEvery: info.bonusEvery,
      enemyHpMul: ENEMY_HP_MUL,
      enemyDamageMul: ENEMY_DAMAGE_MUL,
    });
  }
  if (launch.mode === 'survival') {
    const theme = FRONTS[seed % FRONTS.length]?.theme ?? 'border';
    return new Battle({
      seed,
      map: generateMap(seed, theme),
      players,
      lives: 3,
      enemies: survivalSource(lead.tier, enemyNation),
      maxEnemiesOnField: coop ? 6 : 5,
      spawnInterval: 2,
      bonusEvery: 6,
      enemyHpMul: ENEMY_HP_MUL,
      enemyDamageMul: ENEMY_DAMAGE_MUL,
    });
  }
  // Своя карта: враги уровня танка игрока.
  const map = launch.customMap
    ? prepareMap(parseMap(launch.customMap.rows))
    : generateMap(seed, 'border');
  const info = levelInfo(Math.min(36, (lead.tier - 1) * 6 + 3));
  return new Battle({
    seed,
    map,
    players,
    lives: 3,
    enemies: queueSource(levelEnemies(info, enemyNation, seed)),
    maxEnemiesOnField: 4 + (coop ? 1 : 0),
    spawnInterval: info.spawnInterval,
    bonusEvery: 7,
    enemyHpMul: ENEMY_HP_MUL,
    enemyDamageMul: ENEMY_DAMAGE_MUL,
  });
}
