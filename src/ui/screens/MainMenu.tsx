import { useEffect, useState } from 'preact/hooks';
import { LANGS, loc, setLang, t } from '../../i18n';
import { getTank } from '../../meta/data/tanks';
import { buildSpec } from '../../meta/loadout';
import { getPwaState, onPwaChange, promptInstall } from '../../pwa';
import { ClassBadge, TankPreview, Wallet, roman } from '../common';
import { useStore } from '../store';
import { useLang } from '../useLang';
import type { Navigate } from '../routes';

export function MainMenu({ go }: { go: Navigate }) {
  const lang = useLang();
  const { profile } = useStore();
  const [pwa, setPwa] = useState(getPwaState());
  useEffect(() => onPwaChange(setPwa), []);
  const tank = getTank(profile.currentTank);
  const owned = profile.tanks[tank.id];
  const spec = owned ? buildSpec(tank, owned.config) : null;
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <main class="page menu-page" data-lang={lang}>
      <div class="menu-page__top">
        <Wallet />
      </div>
      <div class="menu-page__body">
        <h1 class="logo">{t('app.title')}</h1>
        <button type="button" class="tank-card" onClick={() => go({ name: 'hangar' })}>
          {spec && <TankPreview spec={spec} size={72} />}
          <span class="tank-card__info">
            <span class="tank-card__label">{t('menu.currentTank')}</span>
            <span class="tank-card__name">
              {roman(tank.tier)} {loc(tank.name)}
            </span>
            <span class="tank-card__meta">
              <ClassBadge cls={tank.cls} /> {t(`nation.${tank.nation}`)}
            </span>
          </span>
        </button>
        <nav class="menu-grid">
          <button type="button" class="btn btn--big" onClick={() => go({ name: 'campaign' })}>
            {t('menu.play')}
          </button>
          <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'survival' })}>
            {t('menu.survival')}
          </button>
          <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'coop' })}>
            {t('menu.coop')}
          </button>
          <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'hangar' })}>
            {t('menu.hangar')}
          </button>
          <button
            type="button"
            class="btn btn--secondary"
            onClick={() => go({ name: 'tree', nation: tank.nation })}
          >
            {t('menu.techTree')}
          </button>
          <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'editor' })}>
            {t('menu.editor')}
          </button>
          <button
            type="button"
            class="btn btn--secondary"
            onClick={() => go({ name: 'achievements' })}
          >
            {t('menu.achievements')}
          </button>
          <button type="button" class="btn btn--secondary" onClick={() => go({ name: 'settings' })}>
            {t('menu.settings')}
          </button>
        </nav>
        <div class="menu-page__extra">
          {pwa.canInstall && (
            <button
              type="button"
              class="btn btn--small btn--secondary"
              onClick={() => void promptInstall()}
            >
              {t('menu.install')}
            </button>
          )}
          {document.fullscreenEnabled && (
            <button type="button" class="btn btn--small btn--secondary" onClick={fullscreen}>
              {t('menu.fullscreen')}
            </button>
          )}
          <div class="menu__lang" role="group" aria-label={t('menu.language')}>
            {LANGS.map((code) => (
              <button
                key={code}
                type="button"
                class={code === lang ? 'chip chip--active' : 'chip'}
                aria-pressed={code === lang}
                onClick={() => setLang(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        {pwa.iosHint && <p class="hint">{t('menu.installIos')}</p>}
        <p class="menu__version">{t('menu.version', { version: __APP_VERSION__ })}</p>
      </div>
    </main>
  );
}
