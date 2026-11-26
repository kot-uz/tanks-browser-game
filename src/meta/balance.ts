import { SPREAD } from '../game/combat';
import type { TankStats } from '../game/types';
import { LEVELS_PER_FRONT, levelInfo } from '../levels/campaign';
import { TANKS, TIER_PRICE, TIER_XP } from './data/tanks';
import type { TankData } from './data/types';
import { ENEMY_HP_MUL } from './launch';
import { buildSpec, enemySpec, stockConfig, topConfig } from './loadout';

/** Вероятность пробития при равномерном разбросе ±SPREAD. */
export function penChance(pen: number, armor: number): number {
  const lo = pen * (1 - SPREAD);
  const hi = pen * (1 + SPREAD);
  if (armor <= lo) return 1;
  if (armor > hi) return 0;
  return (hi - armor) / (hi - lo);
}

/** Ожидаемое число выстрелов ББ до уничтожения (бесконечность, если не пробивает). */
export function shotsToKill(
  attacker: TankStats,
  target: TankStats,
  side: 'front' | 'side',
  hpMul: number,
): number {
  const p = penChance(attacker.penetration, target.armor[side]);
  if (p <= 0) return Infinity;
  const perShot = attacker.damage * (attacker.barrels === 2 ? 1.2 : 1) * p;
  return Math.ceil((target.hp * hpMul) / perShot);
}

export interface TierReport {
  tier: number;
  /** Средние выстрелы до уничтожения врага того же уровня (сток игрока против стока врага), в лоб и в борт. */
  stockFront: number;
  stockSide: number;
  topFront: number;
  /** Сколько врагов своего уровня не пробиваются в лоб стоковым орудием. */
  stockUnpenetrableFront: number;
  /** Выстрелов врага до уничтожения игрока. */
  enemyShotsToKillPlayer: number;
  /** Оценка боёв до исследования и покупки следующей машины. */
  battlesToNext: number;
}

function avg(values: number[]): number {
  const finite = values.filter(Number.isFinite);
  return finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : Infinity;
}

/** Ожидаемые награды за победу на уровне кампании (игрок уничтожает ~60% врагов). */
export function expectedBattleRewards(tier: number): { xp: number; credits: number } {
  const n = (tier - 1) * LEVELS_PER_FRONT + 3;
  const info = levelInfo(Math.max(1, n));
  const kills = Math.round(info.enemyCount * 0.6);
  const avgEnemyHp =
    avg(TANKS.filter((t) => t.tier === tier).map((t) => enemySpec(t, false).stats.hp)) *
    ENEMY_HP_MUL;
  const dmg = kills * avgEnemyHp;
  const xp = (kills * 10 * tier + dmg * 0.3 + 60 * tier) * 1.25;
  const credits =
    (kills * 55 * tier + dmg + 250 * tier) * 1.1 - Math.max(400, (TIER_PRICE[tier] ?? 0) * 0.025);
  return { xp, credits };
}

function tanksOfTier(tier: number): TankData[] {
  return TANKS.filter((t) => t.tier === tier);
}

export function tierReport(tier: number): TierReport {
  const mine = tanksOfTier(tier);
  const enemies = tanksOfTier(tier);
  const sf: number[] = [];
  const ss: number[] = [];
  const tf: number[] = [];
  const back: number[] = [];
  let unpen = 0;
  for (const me of mine) {
    const stock = buildSpec(me, stockConfig(me)).stats;
    const top = buildSpec(me, topConfig(me)).stats;
    for (const e of enemies) {
      const es = enemySpec(e, false).stats;
      const f = shotsToKill(stock, es, 'front', ENEMY_HP_MUL);
      if (!Number.isFinite(f)) unpen++;
      sf.push(f);
      ss.push(shotsToKill(stock, es, 'side', ENEMY_HP_MUL));
      tf.push(shotsToKill(top, es, 'front', ENEMY_HP_MUL));
      back.push(shotsToKill({ ...es, damage: es.damage * 0.7 }, stock, 'front', 1));
    }
  }
  const r = expectedBattleRewards(tier);
  const nextXp = TIER_XP[tier + 1] ?? 0;
  const modulesXp = nextXp * (0.3 + 0.15 + 0.1 + 0.06);
  const nextPrice = TIER_PRICE[tier + 1] ?? 0;
  const battlesXp = (nextXp + modulesXp) / Math.max(1, r.xp);
  const battlesCredits = (nextPrice + nextPrice * 0.4) / Math.max(1, r.credits);
  return {
    tier,
    stockFront: avg(sf),
    stockSide: avg(ss),
    topFront: avg(tf),
    stockUnpenetrableFront: unpen,
    enemyShotsToKillPlayer: avg(back),
    battlesToNext: Math.max(battlesXp, battlesCredits),
  };
}

export function balanceTable(): TierReport[] {
  return [1, 2, 3, 4, 5, 6].map(tierReport);
}
