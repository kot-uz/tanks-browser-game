import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  needRefresh: boolean;
  offlineReady: boolean;
  canInstall: boolean;
  /** iOS Safari вне установленного режима: показываем инструкцию. */
  iosHint: boolean;
}

let state: PwaState = {
  needRefresh: false,
  offlineReady: false,
  canInstall: false,
  iosHint: false,
};
const listeners = new Set<(s: PwaState) => void>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;

function set(patch: Partial<PwaState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

export function getPwaState(): PwaState {
  return state;
}

export function onPwaChange(listener: (s: PwaState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function initPwa(): void {
  if (import.meta.env.DEV) return;
  if ('serviceWorker' in navigator) {
    updateSW = registerSW({
      onNeedRefresh: () => set({ needRefresh: true }),
      onOfflineReady: () => set({ offlineReady: true }),
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    set({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    set({ canInstall: false });
  });
  if (isIos() && !isStandalone()) set({ iosHint: true });
}

export async function promptInstall(): Promise<void> {
  if (!deferredPrompt) return;
  await deferredPrompt.prompt();
  await deferredPrompt.userChoice.catch(() => undefined);
  deferredPrompt = null;
  set({ canInstall: false });
}

export function applyUpdate(): void {
  void updateSW?.(true);
}

export function dismissOfflineReady(): void {
  set({ offlineReady: false });
}
