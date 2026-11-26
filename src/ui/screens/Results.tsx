import { loc, num, t } from '../../i18n';
import { LEVEL_COUNT } from '../../levels/campaign';
import type { BattleSummary } from '../../meta/after-battle';
import { getTank } from '../../meta/data/tanks';
import { CreditsIcon, Stars, XpIcon, roman } from '../common';
import type { Navigate } from '../routes';

export function Results({ summary, go }: { summary: BattleSummary; go: Navigate }) {
  const { launch } = summary;
  const victory = summary.outcome === 'victory';
  const title =
    launch.mode === 'survival'
      ? t('result.survival', { wave: summary.wave ?? 1 })
      : victory
        ? t('result.victory')
        : t('result.defeat');
  const subtitle =
    launch.mode !== 'survival' && !victory
      ? summary.defeatReason === 'base'
        ? t('result.defeatBase')
        : t('result.defeatLives')
      : null;
  const canNext = launch.mode === 'campaign' && victory && (launch.level ?? 0) < LEVEL_COUNT;

  return (
    <main class="page results">
      <div class="results__card panel">
        <h1 class={victory ? 'results__title results__title--win' : 'results__title'}>{title}</h1>
        {subtitle && <p class="results__subtitle">{subtitle}</p>}
        {launch.mode === 'campaign' && victory && (
          <div class="results__stars">
            <Stars n={summary.stars} />
          </div>
        )}
        {summary.newRecord && <p class="results__record">{t('result.newRecord')}</p>}
        {summary.players.map((p, i) => {
          const r = summary.rewards[i];
          const tank = getTank(p.tankId);
          if (!r) return null;
          return (
            <section key={i} class="results__player">
              {summary.players.length > 1 && <h2>{t('hud.player', { n: i + 1 })}</h2>}
              <div class="results__tank">
                {roman(tank.tier)} {loc(tank.name)}
              </div>
              <dl class="stat-list">
                <dt>{t('result.kills')}</dt>
                <dd>{p.kills}</dd>
                <dt>{t('result.damage')}</dt>
                <dd>{num(p.damageDealt)}</dd>
                <dt>{t('result.received')}</dt>
                <dd>{num(p.damageReceived)}</dd>
                <dt>{t('result.accuracy')}</dt>
                <dd>
                  {p.hits} / {p.penetrations} (
                  {p.shots > 0 ? Math.round((p.hits / p.shots) * 100) : 0}%)
                </dd>
              </dl>
              <dl class="stat-list stat-list--money">
                <dt>{t('result.credits')}</dt>
                <dd class="pos">
                  <CreditsIcon /> +{num(r.credits)}
                </dd>
                {r.repair > 0 && (
                  <>
                    <dt>{t('result.repair')}</dt>
                    <dd class="neg">-{num(r.repair)}</dd>
                  </>
                )}
                {r.ammo > 0 && (
                  <>
                    <dt>{t('result.ammo')}</dt>
                    <dd class="neg">-{num(r.ammo)}</dd>
                  </>
                )}
                {r.consumables > 0 && (
                  <>
                    <dt>{t('result.consumables')}</dt>
                    <dd class="neg">-{num(r.consumables)}</dd>
                  </>
                )}
                <dt class="total">{t('result.net')}</dt>
                <dd class={r.net >= 0 ? 'pos total' : 'neg total'}>
                  {r.net >= 0 ? '+' : ''}
                  {num(r.net)}
                </dd>
                <dt>{t('result.xp')}</dt>
                <dd class="xp">
                  <XpIcon /> +{num(r.xp)}
                </dd>
                <dt>{t('result.freeXp')}</dt>
                <dd class="xp">
                  <XpIcon free /> +{num(r.freeXp)}
                </dd>
              </dl>
            </section>
          );
        })}
        {summary.achievements.map((a) => (
          <p key={a.id} class="results__achievement">
            🏅 {t('result.achievement', { name: loc(a.name) })}
          </p>
        ))}
        <div class="row-buttons">
          <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'hangar' })}>
            {t('result.toHangar')}
          </button>
          <button
            type="button"
            class="btn btn--secondary"
            onClick={() => go({ name: 'battle', launch })}
          >
            {t('result.retry')}
          </button>
          {canNext && (
            <button
              type="button"
              class="btn"
              onClick={() =>
                go({ name: 'battle', launch: { ...launch, level: (launch.level ?? 0) + 1 } })
              }
            >
              {t('result.next')}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
