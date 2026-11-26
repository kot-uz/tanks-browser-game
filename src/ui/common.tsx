import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TankClass, TankSpec } from '../game/types';
import { num, t } from '../i18n';
import { drawTank } from '../render/tank-sprite';
import { COLORS } from '../render/palette';
import { useStore } from './store';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function roman(n: number): string {
  return ROMAN[n] ?? String(n);
}

export function CreditsIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="#e0a422" />
      <circle cx="8" cy="8" r="4.6" fill="none" stroke="#fff3c4" stroke-width="1.4" />
    </svg>
  );
}

export function XpIcon({ free = false }: { free?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M8 1l2 4.6 5 .5-3.8 3.3 1.1 4.9L8 11.8 3.7 14.3l1.1-4.9L1 6.1l5-.5z"
        fill={free ? '#7fd1ff' : '#9fd36b'}
      />
    </svg>
  );
}

export function Wallet() {
  const { profile } = useStore();
  return (
    <div class="wallet">
      <span class="wallet__item" title={t('common.credits')}>
        <CreditsIcon /> {num(profile.credits)}
      </span>
      <span class="wallet__item" title={t('common.freeXp')}>
        <XpIcon free /> {num(profile.freeXp)}
      </span>
    </div>
  );
}

export function TopBar({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children?: ComponentChildren;
}) {
  return (
    <header class="topbar">
      {onBack && (
        <button type="button" class="icon-btn" onClick={onBack} aria-label={t('common.back')}>
          <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
            <path
              d="M10 2 4 8l6 6"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      )}
      <h1 class="topbar__title">{title}</h1>
      <div class="topbar__right">
        {children}
        <Wallet />
      </div>
    </header>
  );
}

export function ClassBadge({ cls }: { cls: TankClass }) {
  return (
    <span class={`class-badge class-badge--${cls}`} title={t(`class.${cls}`)}>
      {t(`classShort.${cls}`)}
    </span>
  );
}

/** Изображение танка (вид сверху) на canvas с учётом плотности пикселей. */
export function TankPreview({
  spec,
  size = 96,
  enemy = false,
}: {
  spec: TankSpec;
  size?: number;
  enemy?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const k = (size * dpr) / 24;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 24, 24);
    ctx.translate(12, 13.5);
    drawTank(ctx, { visual: spec.visual, track: 0, marker: enemy ? COLORS.enemy : COLORS.player1 });
  }, [spec, size, enemy]);
  return (
    <canvas
      ref={ref}
      class="tank-preview"
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden="true"
    />
  );
}

let toastSetter: ((s: string | null) => void) | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(text: string): void {
  toastSetter?.(text);
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastSetter?.(null), 2600);
}

export function ToastHost() {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    toastSetter = setText;
    return () => {
      toastSetter = null;
    };
  }, []);
  return text ? (
    <div class="toast toast--top" role="status">
      {text}
    </div>
  ) : null;
}

export function errorText(error: string): string {
  switch (error) {
    case 'notEnoughXp':
      return t('tree.notEnoughXp');
    case 'notEnoughCredits':
      return t('tree.notEnoughCredits');
    default:
      return t('common.locked');
  }
}

export function Stars({ n, max = 3 }: { n: number; max?: number }) {
  return (
    <span class="stars" aria-label={`${n}/${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path
            d="M8 1l2 4.6 5 .5-3.8 3.3 1.1 4.9L8 11.8 3.7 14.3l1.1-4.9L1 6.1l5-.5z"
            fill={i < n ? '#f3c64a' : 'rgba(255,255,255,0.15)'}
          />
        </svg>
      ))}
    </span>
  );
}
