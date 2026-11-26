import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import { migrateProfile, type Profile } from './profile';

/** Абстракция хранилища прогресса: сейчас локальное, позже - облачное. */
export interface StorageAdapter {
  load(): Promise<Profile | null>;
  save(profile: Profile): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'profile';
const LS_KEY = 'tanks2d.profile';

/** IndexedDB, с запасным вариантом в localStorage (если IndexedDB недоступна). */
export class LocalAdapter implements StorageAdapter {
  private store: UseStore | null = null;

  private db(): UseStore | null {
    if (this.store) return this.store;
    try {
      if (typeof indexedDB === 'undefined') return null;
      this.store = createStore('tanks2d', 'kv');
      return this.store;
    } catch {
      return null;
    }
  }

  async load(): Promise<Profile | null> {
    let raw: unknown = null;
    const db = this.db();
    if (db) {
      try {
        raw = await get(KEY, db);
      } catch {
        raw = null;
      }
    }
    if (raw == null) {
      try {
        const s = localStorage.getItem(LS_KEY);
        raw = s ? JSON.parse(s) : null;
      } catch {
        raw = null;
      }
    }
    if (raw == null) return null;
    try {
      return migrateProfile(raw);
    } catch {
      return null;
    }
  }

  async save(profile: Profile): Promise<void> {
    const db = this.db();
    if (db) {
      try {
        await set(KEY, profile, db);
        return;
      } catch {
        // Падаем на localStorage.
      }
    }
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(profile));
    } catch {
      // Сохранить некуда (приватный режим) - прогресс живёт до перезагрузки.
    }
  }

  async clear(): Promise<void> {
    const db = this.db();
    if (db) await del(KEY, db).catch(() => undefined);
    try {
      localStorage.removeItem(LS_KEY);
    } catch {
      // ignore
    }
  }
}

export function exportProfile(profile: Profile): string {
  return JSON.stringify({ app: 'tanks2d', ...profile }, null, 2);
}

export function importProfile(text: string): Profile {
  const raw = JSON.parse(text) as unknown;
  return migrateProfile(raw);
}
