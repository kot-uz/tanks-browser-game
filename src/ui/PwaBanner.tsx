import { useEffect, useState } from 'preact/hooks';
import { t } from '../i18n';
import { applyUpdate, dismissOfflineReady, getPwaState, onPwaChange } from '../pwa';

/** Плашка «доступна новая версия» / «готово к офлайну». */
export function PwaBanner() {
  const [s, setS] = useState(getPwaState());
  useEffect(() => onPwaChange(setS), []);
  useEffect(() => {
    if (!s.offlineReady) return;
    const id = setTimeout(dismissOfflineReady, 4000);
    return () => clearTimeout(id);
  }, [s.offlineReady]);
  if (s.needRefresh) {
    return (
      <div class="toast" role="status">
        <span>{t('pwa.update')}</span>
        <button type="button" class="btn btn--small" onClick={applyUpdate}>
          {t('pwa.reload')}
        </button>
      </div>
    );
  }
  if (s.offlineReady) {
    return (
      <div class="toast" role="status">
        <span>{t('pwa.offline')}</span>
      </div>
    );
  }
  return null;
}
