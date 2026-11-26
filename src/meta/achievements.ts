import type { Battle } from '../game/battle';
import { LEVELS_PER_FRONT, LEVEL_COUNT } from '../levels/campaign';
import { getTank } from './data/tanks';
import type { Localized } from './data/types';
import type { Launch } from './launch';
import type { Profile } from './profile';

export interface AchievementContext {
  profile: Profile;
  battle?: Battle;
  launch?: Launch;
}

export interface Achievement {
  id: string;
  name: Localized;
  description: Localized;
  check: (ctx: AchievementContext) => boolean;
}

const p0 = (b?: Battle) => b?.players[0]?.stats;
const frontDone = (p: Profile, f: number) => {
  for (let i = 1; i <= LEVELS_PER_FRONT; i++) {
    if (!p.campaign.stars[String((f - 1) * LEVELS_PER_FRONT + i)]) return false;
  }
  return true;
};
const maxTier = (p: Profile) => Math.max(...Object.keys(p.tanks).map((id) => getTank(id).tier));

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'firstBlood',
    name: { ru: 'Первая кровь', en: 'First Blood' },
    description: { ru: 'Уничтожьте первый вражеский танк', en: 'Destroy your first enemy tank' },
    check: ({ profile }) => profile.stats.kills >= 1,
  },
  {
    id: 'firstWin',
    name: { ru: 'Первая победа', en: 'First Victory' },
    description: { ru: 'Выиграйте бой', en: 'Win a battle' },
    check: ({ profile }) => profile.stats.victories >= 1,
  },
  {
    id: 'ace',
    name: { ru: 'Ас', en: 'Ace' },
    description: { ru: 'Уничтожьте 15 танков за один бой', en: 'Destroy 15 tanks in one battle' },
    check: ({ battle }) => (p0(battle)?.kills.length ?? 0) >= 15,
  },
  {
    id: 'sniper',
    name: { ru: 'Снайпер', en: 'Sniper' },
    description: {
      ru: 'Попадите 80% снарядов (от 20 выстрелов) за бой',
      en: 'Hit 80% of shots (20+ shots) in a battle',
    },
    check: ({ battle }) => {
      const s = p0(battle);
      return !!s && s.shots >= 20 && s.hits / s.shots >= 0.8;
    },
  },
  {
    id: 'untouchable',
    name: { ru: 'Неуязвимый', en: 'Untouchable' },
    description: { ru: 'Победите, не получив урона', en: 'Win without taking damage' },
    check: ({ battle }) => battle?.outcome === 'victory' && p0(battle)?.damageReceived === 0,
  },
  {
    id: 'tier3',
    name: { ru: 'Новобранец', en: 'Recruit' },
    description: { ru: 'Купите танк III уровня', en: 'Buy a tier III tank' },
    check: ({ profile }) => maxTier(profile) >= 3,
  },
  {
    id: 'tier6',
    name: { ru: 'Танкист', en: 'Tanker' },
    description: { ru: 'Купите танк VI уровня', en: 'Buy a tier VI tank' },
    check: ({ profile }) => maxTier(profile) >= 6,
  },
  {
    id: 'bothNations',
    name: { ru: 'Два фронта', en: 'Two Fronts' },
    description: {
      ru: 'Купите танки II уровня обеих наций',
      en: 'Buy tier II tanks of both nations',
    },
    check: ({ profile }) => {
      const ids = Object.keys(profile.tanks).map(getTank);
      return (
        ids.some((t) => t.nation === 'ussr' && t.tier >= 2) &&
        ids.some((t) => t.nation === 'germany' && t.tier >= 2)
      );
    },
  },
  {
    id: 'front1',
    name: { ru: 'Выпускник', en: 'Graduate' },
    description: { ru: 'Пройдите первый фронт кампании', en: 'Complete the first campaign front' },
    check: ({ profile }) => frontDone(profile, 1),
  },
  {
    id: 'campaign',
    name: { ru: 'Победитель', en: 'Conqueror' },
    description: { ru: 'Пройдите всю кампанию', en: 'Complete the whole campaign' },
    check: ({ profile }) => {
      for (let n = 1; n <= LEVEL_COUNT; n++) if (!profile.campaign.stars[String(n)]) return false;
      return true;
    },
  },
  {
    id: 'stars',
    name: { ru: 'Отличник', en: 'Top Marks' },
    description: { ru: 'Получите 3 звезды на 6 уровнях', en: 'Earn 3 stars on 6 levels' },
    check: ({ profile }) => Object.values(profile.campaign.stars).filter((s) => s >= 3).length >= 6,
  },
  {
    id: 'survivor',
    name: { ru: 'Выживший', en: 'Survivor' },
    description: { ru: 'Доживите до 10-й волны в выживании', en: 'Reach wave 10 in Survival' },
    check: ({ profile }) => profile.survivalBest >= 10,
  },
  {
    id: 'brothers',
    name: { ru: 'Братья по оружию', en: 'Brothers in Arms' },
    description: { ru: 'Победите в кооперативе', en: 'Win a co-op battle' },
    check: ({ battle }) => battle?.outcome === 'victory' && battle.players.length > 1,
  },
  {
    id: 'veteran',
    name: { ru: 'Ветеран', en: 'Veteran' },
    description: { ru: 'Проведите 50 боёв', en: 'Fight 50 battles' },
    check: ({ profile }) => profile.stats.battles >= 50,
  },
  {
    id: 'destroyer',
    name: { ru: 'Гроза танков', en: 'Tank Bane' },
    description: { ru: 'Уничтожьте 500 танков', en: 'Destroy 500 tanks' },
    check: ({ profile }) => profile.stats.kills >= 500,
  },
];

/** Проверяет и выдаёт новые достижения. Возвращает только что полученные. */
export function grantAchievements(ctx: AchievementContext): Achievement[] {
  const got: Achievement[] = [];
  for (const a of ACHIEVEMENTS) {
    if (ctx.profile.achievements.includes(a.id)) continue;
    if (a.check(ctx)) {
      ctx.profile.achievements.push(a.id);
      got.push(a);
    }
  }
  return got;
}
