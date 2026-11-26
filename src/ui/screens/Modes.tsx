import { useState } from 'preact/hooks';
import { loc, t } from '../../i18n';
import { LEVEL_COUNT } from '../../levels/campaign';
import { ACHIEVEMENTS } from '../../meta/achievements';
import { getTank } from '../../meta/data/tanks';
import { buildSpec } from '../../meta/loadout';
import { ClassBadge, TankPreview, TopBar, roman } from '../common';
import type { Navigate } from '../routes';
import { useStore } from '../store';
import { isLevelUnlocked } from './Campaign';

function CurrentTank({ id }: { id: string }) {
  const { profile } = useStore();
  const tank = getTank(id);
  const owned = profile.tanks[id];
  if (!owned) return null;
  return (
    <div class="tank-card tank-card--static">
      <TankPreview spec={buildSpec(tank, owned.config)} size={64} />
      <span class="tank-card__info">
        <span class="tank-card__name">
          {roman(tank.tier)} {loc(tank.name)}
        </span>
        <span class="tank-card__meta">
          <ClassBadge cls={tank.cls} /> {t(`nation.${tank.nation}`)}
        </span>
      </span>
    </div>
  );
}

export function Survival({ go }: { go: Navigate }) {
  const { profile } = useStore();
  return (
    <main class="page">
      <TopBar title={t('survival.title')} onBack={() => go({ name: 'menu' })} />
      <div class="page__content narrow">
        <section class="panel">
          <p>{t('survival.desc')}</p>
          <p class="hint">{t('survival.best', { wave: profile.survivalBest })}</p>
          <CurrentTank id={profile.currentTank} />
          <div class="row-buttons">
            <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'hangar' })}>
              {t('menu.hangar')}
            </button>
            <button
              type="button"
              class="btn"
              onClick={() =>
                go({ name: 'battle', launch: { mode: 'survival', tanks: [profile.currentTank] } })
              }
            >
              {t('survival.start')}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

export function Coop({ go }: { go: Navigate }) {
  const { profile } = useStore();
  const ids = Object.keys(profile.tanks);
  const [p2, setP2] = useState(ids.find((id) => id !== profile.currentTank) ?? profile.currentTank);
  const [mode, setMode] = useState<'campaign' | 'survival'>('campaign');
  let level = 1;
  for (let n = 1; n <= LEVEL_COUNT; n++) if (isLevelUnlocked(profile.campaign.stars, n)) level = n;
  return (
    <main class="page">
      <TopBar title={t('coop.title')} onBack={() => go({ name: 'menu' })} />
      <div class="page__content narrow">
        <section class="panel">
          <p class="hint">{t('coop.desc')}</p>
          <h3>{t('hud.player', { n: 1 })}</h3>
          <CurrentTank id={profile.currentTank} />
          <h3>{t('coop.player2Tank')}</h3>
          <div class="chip-list">
            {ids.map((id) => {
              const tk = getTank(id);
              return (
                <button
                  key={id}
                  type="button"
                  class={id === p2 ? 'chip chip--active' : 'chip'}
                  onClick={() => setP2(id)}
                >
                  {roman(tk.tier)} {loc(tk.name)}
                </button>
              );
            })}
          </div>
          <h3>{t('coop.mode')}</h3>
          <div class="chip-list">
            <button
              type="button"
              class={mode === 'campaign' ? 'chip chip--active' : 'chip'}
              onClick={() => setMode('campaign')}
            >
              {t('menu.play')} · {t('hud.level', { n: level })}
            </button>
            <button
              type="button"
              class={mode === 'survival' ? 'chip chip--active' : 'chip'}
              onClick={() => setMode('survival')}
            >
              {t('menu.survival')}
            </button>
          </div>
          <div class="row-buttons">
            <button
              type="button"
              class="btn"
              onClick={() =>
                go({
                  name: 'battle',
                  launch: {
                    mode,
                    level: mode === 'campaign' ? level : undefined,
                    tanks: [profile.currentTank, p2],
                  },
                })
              }
            >
              {t('campaign.start')}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}

export function Achievements({ go }: { go: Navigate }) {
  const { profile } = useStore();
  const got = new Set(profile.achievements);
  return (
    <main class="page">
      <TopBar title={t('achievements.title')} onBack={() => go({ name: 'menu' })} />
      <div class="page__content narrow">
        <p class="hint">
          {t('achievements.progress', { n: got.size, total: ACHIEVEMENTS.length })}
        </p>
        <div class="achievements">
          {ACHIEVEMENTS.map((a) => (
            <div key={a.id} class={got.has(a.id) ? 'achievement achievement--got' : 'achievement'}>
              <span class="achievement__icon">{got.has(a.id) ? '🏅' : '🔒'}</span>
              <span>
                <b>{loc(a.name)}</b>
                <br />
                <span class="hint">{loc(a.description)}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
