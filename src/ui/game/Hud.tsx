import type { PlayerInput } from '../../engine/input';
import type { Battle } from '../../game/battle';
import {
  CONSUMABLE_KINDS,
  SHELL_KINDS,
  type ConsumableKind,
  type ShellKind,
} from '../../game/types';
import { t } from '../../i18n';

export interface HudPlayer {
  lives: number;
  hp: number;
  maxHp: number;
  reloadFrac: number;
  shell: ShellKind;
  ammo: Record<ShellKind, number>;
  consumables: Record<ConsumableKind, number>;
  alive: boolean;
  shield: number;
  adrenaline: number;
}

export interface HudState {
  enemiesLeft: number | null;
  enemiesQueue: number | null;
  wave: number | null;
  freezeLeft: number;
  fortifyLeft: number;
  players: HudPlayer[];
}

export function hudSnapshot(b: Battle): HudState {
  return {
    enemiesLeft: b.enemiesLeft,
    enemiesQueue: b.enemiesInQueue,
    wave: b.config.enemies.wave ? b.config.enemies.wave() : null,
    freezeLeft: b.freezeLeft,
    fortifyLeft: b.fortifyLeft,
    players: b.players.map((p) => {
      const tank = b.tankById(p.tankId);
      const max = tank ? b.maxHp(tank) : p.spec.stats.hp;
      return {
        lives: p.lives,
        hp: tank ? tank.hp : 0,
        maxHp: max,
        reloadFrac: tank ? 1 - tank.reloadLeft / Math.max(0.01, tank.spec.stats.reload) : 0,
        shell: p.shell,
        ammo: { ...p.ammo },
        consumables: { ...p.consumables },
        alive: !!tank,
        shield: tank ? tank.shieldLeft : 0,
        adrenaline: tank ? tank.adrenalineLeft : 0,
      };
    }),
  };
}

function TankIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <rect x="1" y="2" width="3" height="12" rx="1" fill="currentColor" opacity="0.7" />
      <rect x="12" y="2" width="3" height="12" rx="1" fill="currentColor" opacity="0.7" />
      <rect x="4" y="3" width="8" height="10" rx="1.5" fill="currentColor" />
      <rect x="7.2" y="0" width="1.6" height="6" fill="currentColor" />
    </svg>
  );
}

export function StatusPanel({
  hud,
  title,
  onPause,
  compact,
}: {
  hud: HudState;
  title: string;
  onPause: () => void;
  compact: boolean;
}) {
  const left = hud.enemiesLeft;
  return (
    <div class={compact ? 'hud-status hud-status--compact' : 'hud-status'}>
      <div class="hud-status__title">
        {hud.wave !== null ? t('hud.wave', { wave: hud.wave }) : title}
      </div>
      <div class="hud-status__row">
        <span class="hud-chip hud-chip--enemy" title={t('hud.enemies')}>
          <TankIcon /> {left !== null ? left : '∞'}
        </span>
        {hud.players.map((p, i) => (
          <span key={i} class={`hud-chip hud-chip--p${i + 1}`} title={t('hud.lives')}>
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path
                d="M8 14 C2 10 1 6 4 4 C6 3 7.5 4 8 5.5 C8.5 4 10 3 12 4 C15 6 14 10 8 14Z"
                fill="currentColor"
              />
            </svg>
            {p.lives}
          </span>
        ))}
        {hud.freezeLeft > 0 && (
          <span class="hud-chip hud-chip--freeze">❄ {Math.ceil(hud.freezeLeft)}</span>
        )}
        {hud.fortifyLeft > 0 && (
          <span class="hud-chip hud-chip--fort">▣ {Math.ceil(hud.fortifyLeft)}</span>
        )}
      </div>
      {!compact && left !== null && hud.enemiesQueue !== null && (
        <div class="hud-queue" aria-hidden="true">
          {Array.from({ length: Math.min(30, hud.enemiesQueue) }, (_, i) => (
            <span key={i} class="hud-queue__dot" />
          ))}
        </div>
      )}
      <button type="button" class="hud-pause" onClick={onPause} aria-label={t('hud.pause')}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" />
          <rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" />
        </svg>
      </button>
    </div>
  );
}

export function PlayerPanel({
  hud,
  index,
  input,
  compact,
  showLabel,
}: {
  hud: HudPlayer;
  index: number;
  input: PlayerInput;
  compact: boolean;
  showLabel: boolean;
}) {
  const hpFrac = hud.maxHp > 0 ? Math.max(0, hud.hp / hud.maxHp) : 0;
  const shells = SHELL_KINDS.filter((k) => k === 'ap' || hud.ammo[k] > 0 || k === hud.shell);
  return (
    <div class={compact ? 'hud-player hud-player--compact' : 'hud-player'}>
      {showLabel && (
        <div class={`hud-player__label hud-player__label--p${index + 1}`}>
          {t('hud.player', { n: index + 1 })}
        </div>
      )}
      <div class="hud-bars">
        <div class="bar" title={t('stat.hp')}>
          <div
            class={hpFrac > 0.35 ? 'bar__fill bar__fill--hp' : 'bar__fill bar__fill--low'}
            style={{ width: `${hpFrac * 100}%` }}
          />
          <span class="bar__text">
            {Math.max(0, Math.round(hud.hp))} / {hud.maxHp}
          </span>
        </div>
        <div class="bar bar--thin" title={t('hud.reload')}>
          <div
            class={
              hud.reloadFrac >= 1 ? 'bar__fill bar__fill--ready' : 'bar__fill bar__fill--reload'
            }
            style={{ width: `${Math.min(1, Math.max(0, hud.reloadFrac)) * 100}%` }}
          />
        </div>
      </div>
      <div class="hud-buttons">
        {shells.map((k) => (
          <button
            key={k}
            type="button"
            class={
              k === hud.shell
                ? `shell-btn shell-btn--${k} shell-btn--active`
                : `shell-btn shell-btn--${k}`
            }
            onPointerDown={(e) => {
              e.preventDefault();
              input.selectShell(k);
            }}
            title={t(`shellName.${k}`)}
          >
            <span class="shell-btn__name">{t(`shell.${k}`)}</span>
            <span class="shell-btn__count">{k === 'ap' ? '∞' : hud.ammo[k]}</span>
          </button>
        ))}
      </div>
      <div class="hud-buttons">
        {CONSUMABLE_KINDS.map((k, i) => (
          <button
            key={k}
            type="button"
            class="cons-btn"
            disabled={hud.consumables[k] <= 0}
            onPointerDown={(e) => {
              e.preventDefault();
              input.pulse(`cons${i + 1}` as 'cons1');
            }}
            title={`${t(`cons.${k}`)} (${i + 1})`}
          >
            <ConsumableIcon kind={k} />
            <span class="cons-btn__count">{hud.consumables[k]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ConsumableIcon({ kind }: { kind: ConsumableKind }) {
  if (kind === 'repair') {
    return (
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
        <path
          d="M10.5 1.5a4 4 0 0 0-3.8 5.2L1.5 11.9a1.4 1.4 0 0 0 2 2l5.2-5.2a4 4 0 0 0 5.2-3.8l-2.3 2.3-2.2-.6-.6-2.2z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (kind === 'smoke') {
    return (
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
        <circle cx="5" cy="9" r="3.5" fill="currentColor" opacity="0.8" />
        <circle cx="10" cy="7" r="4" fill="currentColor" />
        <circle cx="11.5" cy="11" r="2.8" fill="currentColor" opacity="0.7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
      <path d="M9.5 1 3 9h4.5L6 15l7-8.5H8.5z" fill="currentColor" />
    </svg>
  );
}
