import { LANGS, setLang, t } from '../i18n';
import { FieldCanvas } from './FieldCanvas';
import { useLang } from './useLang';

export function App() {
  const lang = useLang();

  return (
    <main class="screen">
      <FieldCanvas />
      <div class="menu">
        <h1 class="menu__title">{t('app.title')}</h1>
        <nav class="menu__buttons">
          {(['menu.play', 'menu.hangar', 'menu.settings'] as const).map((key) => (
            <button key={key} class="btn" type="button" disabled title={t('menu.soon')}>
              {t(key)}
            </button>
          ))}
        </nav>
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
        <p class="menu__version">{t('menu.version', { version: __APP_VERSION__ })}</p>
      </div>
    </main>
  );
}
