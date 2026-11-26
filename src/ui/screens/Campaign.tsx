import { useState } from 'preact/hooks';
import { loc, t } from '../../i18n';
import { FRONTS, LEVELS_PER_FRONT, LEVEL_COUNT, levelInfo } from '../../levels/campaign';
import { getTank } from '../../meta/data/tanks';
import { ClassBadge, Stars, TopBar, roman } from '../common';
import type { Navigate } from '../routes';
import { useStore } from '../store';

export function isLevelUnlocked(stars: Record<string, number>, n: number): boolean {
  return n === 1 || (stars[String(n - 1)] ?? 0) > 0;
}

export function Campaign({ go }: { go: Navigate }) {
  const { profile } = useStore();
  const stars = profile.campaign.stars;
  const firstOpen = (() => {
    for (let n = 1; n <= LEVEL_COUNT; n++) if (!stars[String(n)]) return n;
    return LEVEL_COUNT;
  })();
  const [selected, setSelected] = useState<number>(firstOpen);
  const info = levelInfo(selected);
  const tank = getTank(profile.currentTank);
  const unlocked = isLevelUnlocked(stars, selected);

  return (
    <main class="page">
      <TopBar title={t('campaign.title')} onBack={() => go({ name: 'menu' })} />
      <div class="page__content campaign">
        <div class="campaign__fronts">
          {FRONTS.map((front, fi) => (
            <section key={fi} class="front">
              <h2 class="front__title">
                {t('campaign.front', { n: fi + 1, name: loc(front.name) })}
              </h2>
              <div class="front__levels">
                {Array.from({ length: LEVELS_PER_FRONT }, (_, li) => {
                  const n = fi * LEVELS_PER_FRONT + li + 1;
                  const open = isLevelUnlocked(stars, n);
                  return (
                    <button
                      key={n}
                      type="button"
                      class={`level-tile${n === selected ? ' level-tile--selected' : ''}${open ? '' : ' level-tile--locked'}`}
                      onClick={() => setSelected(n)}
                    >
                      <span class="level-tile__n">{n}</span>
                      {open ? (
                        <Stars n={stars[String(n)] ?? 0} />
                      ) : (
                        <span class="level-tile__lock">🔒</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <aside class="campaign__details panel">
          <h2>{t('hud.level', { n: selected })}</h2>
          <p>{t('campaign.recommended', { tier: roman(info.recommendedTier) })}</p>
          <p>{t('campaign.enemies', { n: info.enemyCount })}</p>
          <div class="campaign__tank">
            <ClassBadge cls={tank.cls} /> {roman(tank.tier)} {loc(tank.name)}
          </div>
          {tank.tier < info.recommendedTier && <p class="warning">{t('campaign.tierWarning')}</p>}
          {!unlocked && <p class="hint">{t('campaign.lockedHint')}</p>}
          <div class="row-buttons">
            <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'hangar' })}>
              {t('menu.hangar')}
            </button>
            <button
              type="button"
              class="btn"
              disabled={!unlocked}
              onClick={() =>
                go({
                  name: 'battle',
                  launch: { mode: 'campaign', level: selected, tanks: [profile.currentTank] },
                })
              }
            >
              {t('campaign.start')}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}
