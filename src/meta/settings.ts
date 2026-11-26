import { ACTIONS, DEFAULT_KEYS_SOLO, type Action, type KeyMap } from '../engine/input';

export type TouchMode = 'auto' | 'on' | 'off';

export interface Settings {
  sfxVolume: number;
  musicVolume: number;
  shake: boolean;
  vibration: boolean;
  touchMode: TouchMode;
  touchSize: number;
  touchOpacity: number;
  showFps: boolean;
  keys: KeyMap;
  tutorialSeen: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  sfxVolume: 0.7,
  musicVolume: 0.4,
  shake: true,
  vibration: true,
  touchMode: 'auto',
  touchSize: 1,
  touchOpacity: 0.55,
  showFps: false,
  keys: DEFAULT_KEYS_SOLO,
  tutorialSeen: false,
};

const KEY = 'tanks2d.settings';

function sanitizeKeys(raw: unknown): KeyMap {
  const out = {} as KeyMap;
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<Action, unknown>>;
  for (const a of ACTIONS) {
    const v = src[a];
    out[a] =
      Array.isArray(v) && v.every((x) => typeof x === 'string')
        ? (v as string[])
        : [...DEFAULT_KEYS_SOLO[a]];
  }
  return out;
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...structuredClone(DEFAULT_SETTINGS), ...parsed, keys: sanitizeKeys(parsed.keys) };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Хранилище недоступно - настройки живут до перезагрузки.
  }
}

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    window.matchMedia?.('(pointer: coarse)').matches === true
  );
}

export function touchEnabled(s: Settings): boolean {
  return s.touchMode === 'on' || (s.touchMode === 'auto' && isTouchDevice());
}
