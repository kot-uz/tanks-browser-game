import { describe, expect, it } from 'vitest';
import { detectLang, translate } from '../src/i18n';
import { ru } from '../src/i18n/ru';
import { en } from '../src/i18n/en';

describe('detectLang', () => {
  it('выбирает русский для ru и соседних локалей', () => {
    expect(detectLang(['ru-RU'])).toBe('ru');
    expect(detectLang(['uk', 'en'])).toBe('ru');
  });

  it('берёт первый поддерживаемый язык из списка', () => {
    expect(detectLang(['de-DE', 'en-US', 'ru'])).toBe('en');
  });

  it('по умолчанию английский', () => {
    expect(detectLang([])).toBe('en');
    expect(detectLang(['fr'])).toBe('en');
  });
});

describe('translate', () => {
  it('подставляет параметры', () => {
    expect(translate('ru', 'menu.version', { version: '1.0' })).toBe('Версия 1.0');
    expect(translate('en', 'menu.version', { version: '1.0' })).toBe('Version 1.0');
  });

  it('оставляет неизвестные плейсхолдеры как есть', () => {
    expect(translate('en', 'menu.version', {})).toBe('Version {version}');
  });
});

describe('словари', () => {
  const all = { ru, en };

  it('содержат одинаковые ключи', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
  });

  it('не содержат длинного тире и пустых строк', () => {
    for (const [lang, dict] of Object.entries(all)) {
      for (const [key, value] of Object.entries(dict)) {
        expect(value, `${lang}:${key}`).not.toContain('—');
        expect(value.trim(), `${lang}:${key}`).not.toBe('');
      }
    }
  });
});
