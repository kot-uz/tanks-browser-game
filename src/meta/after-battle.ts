import type { Battle } from '../game/battle';
import { levelInfo } from '../levels/campaign';
import { grantAchievements, type Achievement } from './achievements';
import { getTank } from './data/tanks';
import { applyRewards, computeRewards, type BattleRewards } from './economy';
import type { Launch } from './launch';
import type { Profile } from './profile';

export interface BattleSummary {
  launch: Launch;
  outcome: 'victory' | 'defeat';
  defeatReason: 'base' | 'lives' | null;
  wave: number | null;
  rewards: BattleRewards[];
  stars: number;
  newRecord: boolean;
  achievements: Achievement[];
  players: {
    tankId: string;
    kills: number;
    damageDealt: number;
    damageReceived: number;
    shots: number;
    hits: number;
    penetrations: number;
  }[];
}

/** Применяет итоги боя к профилю и возвращает сводку для экрана результатов. */
export function processBattle(profile: Profile, battle: Battle, launch: Launch): BattleSummary {
  const outcome = battle.outcome ?? 'defeat';
  const wave = battle.config.enemies.wave ? battle.config.enemies.wave() : null;
  const tier =
    launch.mode === 'campaign' && launch.level
      ? levelInfo(launch.level).recommendedTier
      : getTank(launch.tanks[0] as string).tier;
  const rewards = launch.tanks.map((tankId, i) => {
    const r = computeRewards(battle, i, tankId, {
      mode: launch.mode,
      difficultyTier: tier,
      wave: wave ?? undefined,
    });
    applyRewards(profile, tankId, r);
    return r;
  });
  const stars = Math.max(0, ...rewards.map((r) => r.stars));
  if (launch.mode === 'campaign' && launch.level && outcome === 'victory') {
    const key = String(launch.level);
    profile.campaign.stars[key] = Math.max(profile.campaign.stars[key] ?? 0, stars);
  }
  let newRecord = false;
  if (launch.mode === 'survival' && wave !== null && wave > profile.survivalBest) {
    profile.survivalBest = wave;
    newRecord = true;
  }
  const s = profile.stats;
  s.battles++;
  if (outcome === 'victory') s.victories++;
  if (battle.defeatReason === 'base') s.basesLost++;
  for (const p of battle.players) {
    s.kills += p.stats.kills.length;
    s.damage += p.stats.damageDealt;
    s.shots += p.stats.shots;
    s.hits += p.stats.hits;
    s.bonuses += p.stats.bonuses;
    s.maxKillsInBattle = Math.max(s.maxKillsInBattle, p.stats.kills.length);
  }
  const achievements = grantAchievements({ profile, battle, launch });
  return {
    launch,
    outcome,
    defeatReason: battle.defeatReason,
    wave,
    rewards,
    stars,
    newRecord,
    achievements,
    players: battle.players.map((p, i) => ({
      tankId: launch.tanks[i] as string,
      kills: p.stats.kills.length,
      damageDealt: p.stats.damageDealt,
      damageReceived: p.stats.damageReceived,
      shots: p.stats.shots,
      hits: p.stats.hits,
      penetrations: p.stats.penetrations,
    })),
  };
}
