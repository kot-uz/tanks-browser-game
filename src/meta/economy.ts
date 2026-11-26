import type { Battle } from '../game/battle';
import { CONSUMABLE_KINDS, SHELL_KINDS } from '../game/types';
import { CONSUMABLES, shellPrice } from './data/shop';
import { getTank } from './data/tanks';
import type { Profile } from './profile';

export type BattleMode = 'campaign' | 'survival' | 'custom';

export interface BattleRewards {
  victory: boolean;
  stars: number;
  kills: number;
  credits: number;
  xp: number;
  freeXp: number;
  repair: number;
  ammo: number;
  consumables: number;
  /** Итог по кредитам с учётом расходов (может быть отрицательным). */
  net: number;
}

export interface RewardContext {
  mode: BattleMode;
  /** Уровень кампании (рекомендуемый tier) или волна выживания. */
  difficultyTier: number;
  wave?: number;
}

/** Звёзды за победу: 1 - победа, 2 - без потери жизней, 3 - уничтожено ≥ 60% врагов лично. */
export function computeStars(b: Battle, playerIndex: number): number {
  if (b.outcome !== 'victory') return 0;
  const p = b.players[playerIndex];
  if (!p) return 0;
  let stars = 1;
  if (p.stats.livesLost === 0) stars++;
  const total = b.config.enemies.total ?? 0;
  if (total > 0 && p.stats.kills.length >= total * 0.6) stars++;
  return stars;
}

export function computeRewards(
  b: Battle,
  playerIndex: number,
  tankId: string,
  ctx: RewardContext,
): BattleRewards {
  const p = b.players[playerIndex];
  const tank = getTank(tankId);
  if (!p) throw new Error('No such player');
  const st = p.stats;
  const victory = b.outcome === 'victory';
  const stars = computeStars(b, playerIndex);
  const killXp = st.kills.reduce((s, k) => s + 10 * k.tier, 0);
  const killCredits = st.kills.reduce((s, k) => s + 55 * k.tier, 0);
  const t = Math.max(1, ctx.difficultyTier);
  let xp = killXp + st.damageDealt * 0.3;
  let credits = killCredits + st.damageDealt * 1.0 + st.bonusCredits * 150 * t;
  if (victory) {
    xp += 60 * t;
    credits += 250 * t;
  }
  if (ctx.mode === 'survival') {
    const wave = ctx.wave ?? 1;
    xp += 25 * wave;
    credits += 120 * wave;
  }
  if (ctx.mode === 'custom') {
    xp *= 0.5;
    credits *= 0.5;
  }
  if (!victory && ctx.mode === 'campaign') {
    xp *= 0.7;
    credits *= 0.7;
  }
  xp *= 1 + 0.1 * stars;
  credits *= 1 + 0.05 * stars;
  xp = Math.round(xp);
  credits = Math.round(credits);

  const maxHp = p.spec.stats.hp;
  const repairBase = Math.max(400, tank.price * 0.025);
  const repair = Math.round(
    Math.min(repairBase * 3, (repairBase * st.damageReceived) / Math.max(1, maxHp)),
  );
  let ammo = 0;
  for (const k of SHELL_KINDS) ammo += st.shellsUsed[k] * shellPrice(k, tank.tier);
  let consumables = 0;
  for (const k of CONSUMABLE_KINDS) {
    consumables += st.consumablesUsed[k] * (CONSUMABLES.find((c) => c.id === k)?.price ?? 0);
  }
  return {
    victory,
    stars,
    kills: st.kills.length,
    credits,
    xp,
    freeXp: Math.round(xp * 0.05),
    repair,
    ammo,
    consumables,
    net: credits - repair - ammo - consumables,
  };
}

/** Начисляет награды в профиль. Кредиты не уходят в минус: нехватку прощаем. */
export function applyRewards(p: Profile, tankId: string, r: BattleRewards): void {
  p.credits = Math.max(0, p.credits + r.net);
  p.tankXp[tankId] = (p.tankXp[tankId] ?? 0) + r.xp;
  p.freeXp += r.freeXp;
  const owned = p.tanks[tankId];
  if (owned) {
    owned.crewXp += r.xp;
    owned.battles++;
    if (r.victory) owned.victories++;
  }
}
