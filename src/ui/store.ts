import { useEffect, useState } from 'preact/hooks';
import { newProfile, type Profile } from '../meta/profile';
import { loadSettings, saveSettings, type Settings } from '../meta/settings';
import { LocalAdapter, type StorageAdapter } from '../meta/storage';

/** Глобальное состояние: профиль игрока и настройки. Изменения сохраняются с задержкой. */
let profile: Profile = newProfile();
let settings: Settings = loadSettings();
let version = 0;
let ready = false;
const listeners = new Set<() => void>();
const adapter: StorageAdapter = new LocalAdapter();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function notify(): void {
  version++;
  listeners.forEach((l) => l());
}

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    profile.updatedAt = Date.now();
    void adapter.save(profile);
  }, 300);
}

export async function initStore(): Promise<void> {
  const loaded = await adapter.load();
  if (loaded) profile = loaded;
  else void adapter.save(profile);
  ready = true;
  notify();
}

export function getProfile(): Profile {
  return profile;
}

export function getSettings(): Settings {
  return settings;
}

export function isReady(): boolean {
  return ready;
}

/** Изменить профиль. Функция мутирует объект на месте; результат функции возвращается. */
export function updateProfile<T>(fn: (p: Profile) => T): T {
  const result = fn(profile);
  notify();
  scheduleSave();
  return result;
}

export function replaceProfile(p: Profile): void {
  profile = p;
  notify();
  scheduleSave();
}

export async function resetProfile(): Promise<void> {
  await adapter.clear();
  profile = newProfile();
  notify();
  scheduleSave();
}

export function updateSettings(patch: Partial<Settings>): void {
  settings = { ...settings, ...patch };
  saveSettings(settings);
  notify();
}

/** Сохранить немедленно (например, при сворачивании). */
export function flushSave(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    void adapter.save(profile);
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushSave();
  });
}

/** Перерисовка компонента при любом изменении профиля или настроек. */
export function useStore(): { profile: Profile; settings: Settings; version: number } {
  const [, setV] = useState(version);
  useEffect(() => {
    const l = () => setV(version);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { profile, settings, version };
}
