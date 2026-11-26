import { useState } from 'preact/hooks';
import { Battle, queueSource } from '../game/battle';
import { LANGS, setLang, t } from '../i18n';
import { enemyNationFor, levelEnemies, levelInfo, levelMap } from '../levels/campaign';
import { getTank } from '../meta/data/tanks';
import { buildSpec, stockConfig } from '../meta/loadout';
import { loadSettings } from '../meta/settings';
import { FieldCanvas } from './FieldCanvas';
import { GameScreen } from './game/GameScreen';
import { useLang } from './useLang';

function makeLevelBattle(n: number): Battle {
  const info = levelInfo(n);
  const tank = getTank('ms1');
  return new Battle({
    seed: n * 1000 + (Date.now() % 1000),
    map: levelMap(n),
    players: [
      {
        spec: buildSpec(tank, stockConfig(tank)),
        consumables: { repair: 1, smoke: 1, adrenaline: 1 },
      },
    ],
    lives: 3,
    enemies: queueSource(levelEnemies(info, enemyNationFor(tank.nation), n)),
    maxEnemiesOnField: info.maxOnField,
    spawnInterval: info.spawnInterval,
    bonusEvery: info.bonusEvery,
    enemyHpMul: 0.55,
    enemyDamageMul: 0.7,
  });
}

export function App() {
  const lang = useLang();
  const [screen, setScreen] = useState<'menu' | 'battle'>('menu');
  const [settings] = useState(loadSettings);

  if (screen === 'battle') {
    return (
      <GameScreen
        title={t('hud.level', { n: 1 })}
        makeBattle={() => makeLevelBattle(1)}
        settings={settings}
        coop={false}
        onFinish={() => setScreen('menu')}
        onQuit={() => setScreen('menu')}
      />
    );
  }

  return (
    <main class="screen">
      <FieldCanvas />
      <div class="menu">
        <h1 class="menu__title">{t('app.title')}</h1>
        <nav class="menu__buttons">
          <button class="btn" type="button" onClick={() => setScreen('battle')}>
            {t('menu.play')}
          </button>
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
