import { ru, type MessageKey } from './ru';
import { en } from './en';

export type Lang = 'ru' | 'en';
export type { MessageKey };

export const LANGS: readonly Lang[] = ['ru', 'en'];

const dictionaries: Record<Lang, Record<MessageKey, string>> = { ru, en };
const STORAGE_KEY = 'tanks2d.lang';

/** Выбирает язык по списку предпочтений браузера; по умолчанию английский. */
export function detectLang(preferred: readonly string[]): Lang {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'ru' || base === 'be' || base === 'uk' || base === 'kk') return 'ru';
    if (base === 'en') return 'en';
  }
  return 'en';
}

export function translate(
  lang: Lang,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const template = dictionaries[lang][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

function readStoredLang(): Lang | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'ru' || value === 'en' ? value : null;
  } catch {
    return null;
  }
}

let current: Lang =
  readStoredLang() ??
  detectLang(typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]));
const listeners = new Set<(lang: Lang) => void>();

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Хранилище недоступно (приватный режим) - язык просто не запомнится.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  listeners.forEach((listener) => listener(lang));
}

export function onLangChange(listener: (lang: Lang) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  return translate(current, key, params);
}

/** Строка из данных с переводами ({ ru, en }). */
export function loc(value: { ru: string; en: string }): string {
  return value[current];
}

/** Число с разделением разрядов по текущему языку. */
export function num(value: number): string {
  return Math.round(value).toLocaleString(current === 'ru' ? 'ru-RU' : 'en-US');
}
