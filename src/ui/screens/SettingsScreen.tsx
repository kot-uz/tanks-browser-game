import { useEffect, useRef, useState } from 'preact/hooks';
import { ACTIONS, DEFAULT_KEYS_SOLO, type Action, type KeyMap } from '../../engine/input';
import { LANGS, setLang, t } from '../../i18n';
import type { TouchMode } from '../../meta/settings';
import { exportProfile, importProfile } from '../../meta/storage';
import { TopBar, showToast } from '../common';
import type { Navigate } from '../routes';
import { getProfile, replaceProfile, resetProfile, updateSettings, useStore } from '../store';
import { useLang } from '../useLang';

export function keyLabel(code: string): string {
  const arrows: Record<string, string> = {
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
  };
  if (arrows[code]) return arrows[code] as string;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code.replace('Left', ' L').replace('Right', ' R');
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label class="setting">
      <span>{label}</span>
      <input
        type="checkbox"
        class="switch"
        checked={value}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
      />
    </label>
  );
}

function Slider({
  label,
  value,
  min = 0,
  max = 1,
  step = 0.05,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label class="setting">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onInput={(e) => onChange(Number((e.target as HTMLInputElement).value))}
      />
    </label>
  );
}

export function SettingsScreen({ go }: { go: Navigate }) {
  const lang = useLang();
  const { settings } = useStore();
  const [rebinding, setRebinding] = useState<Action | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!rebinding) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && rebinding !== 'pause') {
        setRebinding(null);
        return;
      }
      const keys: KeyMap = structuredClone(settings.keys);
      for (const a of ACTIONS) keys[a] = keys[a].filter((c) => c !== e.code);
      keys[rebinding] = [e.code];
      updateSettings({ keys });
      setRebinding(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [rebinding, settings.keys]);

  const doExport = () => {
    const blob = new Blob([exportProfile(getProfile())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tanks2d-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const doImport = async (file: File) => {
    try {
      replaceProfile(importProfile(await file.text()));
      showToast(t('settings.importOk'));
    } catch {
      showToast(t('settings.importError'));
    }
  };

  const touchModes: TouchMode[] = ['auto', 'on', 'off'];
  const touchLabel = {
    auto: t('settings.touchAuto'),
    on: t('settings.touchOn'),
    off: t('settings.touchOff'),
  };

  return (
    <main class="page" data-lang={lang}>
      <TopBar title={t('settings.title')} onBack={() => go({ name: 'menu' })} />
      <div class="page__content narrow settings">
        <section class="panel">
          <div class="setting">
            <span>{t('menu.language')}</span>
            <div class="chip-list">
              {LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  class={code === lang ? 'chip chip--active' : 'chip'}
                  onClick={() => setLang(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <Slider
            label={t('settings.sound')}
            value={settings.sfxVolume}
            onChange={(v) => updateSettings({ sfxVolume: v })}
          />
          <Slider
            label={t('settings.music')}
            value={settings.musicVolume}
            onChange={(v) => updateSettings({ musicVolume: v })}
          />
          <Toggle
            label={t('settings.shake')}
            value={settings.shake}
            onChange={(v) => updateSettings({ shake: v })}
          />
          <Toggle
            label={t('settings.vibration')}
            value={settings.vibration}
            onChange={(v) => updateSettings({ vibration: v })}
          />
          <Toggle
            label={t('settings.showFps')}
            value={settings.showFps}
            onChange={(v) => updateSettings({ showFps: v })}
          />
        </section>

        <section class="panel">
          <h3>{t('settings.touchControls')}</h3>
          <div class="setting">
            <div class="chip-list">
              {touchModes.map((m) => (
                <button
                  key={m}
                  type="button"
                  class={settings.touchMode === m ? 'chip chip--active' : 'chip'}
                  onClick={() => updateSettings({ touchMode: m })}
                >
                  {touchLabel[m]}
                </button>
              ))}
            </div>
          </div>
          <Slider
            label={t('settings.touchSize')}
            value={settings.touchSize}
            min={0.7}
            max={1.4}
            onChange={(v) => updateSettings({ touchSize: v })}
          />
          <Slider
            label={t('settings.touchOpacity')}
            value={settings.touchOpacity}
            min={0.2}
            max={0.9}
            onChange={(v) => updateSettings({ touchOpacity: v })}
          />
        </section>

        <section class="panel">
          <h3>{t('settings.controls')}</h3>
          <p class="hint">{t('settings.rebindHint')}</p>
          <div class="keys">
            {ACTIONS.map((a) => (
              <div key={a} class="setting">
                <span>{t(`action.${a}`)}</span>
                <button
                  type="button"
                  class={rebinding === a ? 'key-btn key-btn--wait' : 'key-btn'}
                  onClick={() => setRebinding(a)}
                >
                  {rebinding === a
                    ? t('settings.pressKey')
                    : settings.keys[a].map(keyLabel).join(' / ') || '-'}
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            class="btn btn--secondary btn--small"
            onClick={() => updateSettings({ keys: structuredClone(DEFAULT_KEYS_SOLO) })}
          >
            {t('settings.resetKeys')}
          </button>
        </section>

        <section class="panel">
          <h3>{t('settings.data')}</h3>
          <div class="row-buttons">
            <button type="button" class="btn btn--secondary" onClick={doExport}>
              {t('settings.export')}
            </button>
            <button
              type="button"
              class="btn btn--secondary"
              onClick={() => fileRef.current?.click()}
            >
              {t('settings.import')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = (e.target as HTMLInputElement).files?.[0];
                if (f) void doImport(f);
                (e.target as HTMLInputElement).value = '';
              }}
            />
            <button
              type="button"
              class="btn btn--secondary"
              onClick={() => updateSettings({ tutorialSeen: false })}
            >
              {t('settings.tutorial')}
            </button>
            <button type="button" class="btn btn--danger" onClick={() => setConfirmReset(true)}>
              {t('settings.reset')}
            </button>
          </div>
        </section>
      </div>
      {confirmReset && (
        <div class="overlay">
          <div class="dialog">
            <p>{t('settings.resetConfirm')}</p>
            <div class="row-buttons">
              <button
                type="button"
                class="btn btn--secondary"
                onClick={() => setConfirmReset(false)}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                class="btn btn--danger"
                onClick={() => {
                  setConfirmReset(false);
                  void resetProfile();
                }}
              >
                {t('settings.reset')}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
