import { useEffect, useState } from 'preact/hooks';
import type { Battle } from '../game/battle';
import type { GameEvent } from '../game/entities';
import { t } from '../i18n';
import { processBattle } from '../meta/after-battle';
import { createBattle, type Launch } from '../meta/launch';
import type { Settings } from '../meta/settings';
import { ToastHost } from './common';
import { GameScreen } from './game/GameScreen';
import { PwaBanner } from './PwaBanner';
import type { Route } from './routes';
import { Campaign } from './screens/Campaign';
import { Hangar } from './screens/Hangar';
import { MainMenu } from './screens/MainMenu';
import { Achievements, Coop, Survival } from './screens/Modes';
import { Results } from './screens/Results';
import { SettingsScreen } from './screens/SettingsScreen';
import { Editor } from './screens/Editor';
import { TechTree } from './screens/TechTree';
import { getProfile, initStore, isReady, updateProfile, updateSettings, useStore } from './store';
import { useLang } from './useLang';

let battleCounter = 0;

function battleTitle(launch: Launch): string {
  if (launch.mode === 'campaign' && launch.level) return t('hud.level', { n: launch.level });
  if (launch.mode === 'survival') return t('menu.survival');
  return launch.customMap?.name ?? t('menu.editor');
}

export interface AppHooks {
  onEvents?: (events: readonly GameEvent[]) => void;
  onScreen?: (route: Route) => void;
  onSettings?: (settings: Settings) => void;
}

export function App({ hooks }: { hooks?: AppHooks }) {
  useLang();
  const { settings } = useStore();
  const [route, setRoute] = useState<Route>({ name: 'menu' });
  const [ready, setReady] = useState(isReady());

  useEffect(() => {
    if (!ready) void initStore().then(() => setReady(true));
  }, [ready]);

  useEffect(() => {
    hooks?.onScreen?.(route);
    window.scrollTo(0, 0);
  }, [route, hooks]);

  useEffect(() => {
    hooks?.onSettings?.(settings);
  }, [settings, hooks]);

  const go = (r: Route) => setRoute(r);

  if (!ready) return <div class="loading">{t('app.title')}</div>;

  let screen;
  switch (route.name) {
    case 'menu':
      screen = <MainMenu go={go} />;
      break;
    case 'campaign':
      screen = <Campaign go={go} />;
      break;
    case 'hangar':
      screen = <Hangar go={go} />;
      break;
    case 'tree':
      screen = <TechTree go={go} nation={route.nation} />;
      break;
    case 'survival':
      screen = <Survival go={go} />;
      break;
    case 'coop':
      screen = <Coop go={go} />;
      break;
    case 'achievements':
      screen = <Achievements go={go} />;
      break;
    case 'editor':
      screen = <Editor go={go} />;
      break;
    case 'settings':
      screen = <SettingsScreen go={go} />;
      break;
    case 'results':
      screen = <Results summary={route.summary} go={go} />;
      break;
    case 'battle': {
      const launch = route.launch;
      const showTutorial =
        !settings.tutorialSeen && launch.mode === 'campaign' && launch.level === 1;
      screen = (
        <GameScreen
          key={`battle-${battleCounter}`}
          title={battleTitle(launch)}
          makeBattle={(): Battle =>
            createBattle(getProfile(), launch, (Date.now() + ++battleCounter * 7919) >>> 0)
          }
          settings={settings}
          coop={launch.tanks.length > 1}
          tutorial={showTutorial}
          onTutorialDone={() => updateSettings({ tutorialSeen: true })}
          onEvents={hooks?.onEvents}
          onFinish={(battle) => {
            const summary = updateProfile((p) => processBattle(p, battle, launch));
            go({ name: 'results', summary });
          }}
          onQuit={() => go(launch.mode === 'campaign' ? { name: 'campaign' } : { name: 'menu' })}
        />
      );
      break;
    }
    default:
      screen = (
        <main class="page">
          <div class="page__content narrow">
            <p>{t('common.soon')}</p>
            <button type="button" class="btn" onClick={() => go({ name: 'menu' })}>
              {t('common.back')}
            </button>
          </div>
        </main>
      );
  }

  return (
    <>
      {screen}
      <ToastHost />
      <PwaBanner />
    </>
  );
}
