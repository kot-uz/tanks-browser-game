import { useEffect, useState } from 'preact/hooks';
import { getLang, onLangChange, type Lang } from '../i18n';

/** Перерисовывает компонент при смене языка. */
export function useLang(): Lang {
  const [lang, setLangState] = useState(getLang());
  useEffect(() => onLangChange(setLangState), []);
  return lang;
}
