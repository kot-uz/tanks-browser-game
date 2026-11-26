import { render } from 'preact';
import { audio } from './engine/audio';
import type { GameEvent } from './game/entities';
import { getLang } from './i18n';
import { initPwa } from './pwa';
import { App, type AppHooks } from './ui/App';
import { getSettings } from './ui/store';
import './styles.css';

document.documentElement.lang = getLang();
initPwa();

// Звук разрешён только после жеста пользователя.
const unlock = () => {
  const s = getSettings();
  audio.setVolumes(s.sfxVolume, s.musicVolume);
  audio.unlock();
};
window.addEventListener('pointerdown', unlock, { capture: true });
window.addEventListener('keydown', unlock, { capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.suspend();
  else audio.resume();
});
// Щелчок на кнопках интерфейса (кроме игровых).
document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement | null;
  if (el?.closest('button') && !el.closest('.game')) audio.click();
});

function vibrate(events: readonly GameEvent[]): void {
  if (!getSettings().vibration || typeof navigator.vibrate !== 'function') return;
  for (const e of events) {
    if (e.type === 'hit' && e.team === 'player' && e.penetrated) navigator.vibrate(35);
    else if (e.type === 'tankDestroyed' && e.team === 'player') navigator.vibrate([60, 40, 120]);
    else if (e.type === 'baseDestroyed') navigator.vibrate(300);
  }
}

const hooks: AppHooks = {
  onEvents: (events) => {
    audio.handleEvents(events);
    vibrate(events);
  },
  onScreen: (route) => {
    audio.setMusic(route.name === 'battle' ? 'battle' : 'menu');
  },
  onSettings: (s) => audio.setVolumes(s.sfxVolume, s.musicVolume),
};

const root = document.getElementById('app');
if (root) render(<App hooks={hooks} />, root);
