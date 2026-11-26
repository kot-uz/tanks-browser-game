import { useEffect, useRef, useState } from 'preact/hooks';
import type { PlayerInput } from '../../engine/input';
import type { Dir } from '../../game/types';
import { t } from '../../i18n';

interface Props {
  input: PlayerInput;
  size: number;
  opacity: number;
}

const DEAD_ZONE = 14;

/** Плавающий джойстик: появляется там, где коснулись, 4 направления. */
export function Joystick({ input, size, opacity }: Props) {
  const zoneRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ ox: number; oy: number; kx: number; ky: number } | null>(
    null,
  );
  const pointer = useRef<number | null>(null);
  const radius = 52 * size;

  useEffect(
    () => () => {
      input.externalDir = null;
    },
    [input],
  );

  const update = (e: PointerEvent, ox: number, oy: number) => {
    const rect = zoneRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let dx = x - ox;
    let dy = y - oy;
    const len = Math.hypot(dx, dy);
    if (len > radius) {
      dx = (dx / len) * radius;
      dy = (dy / len) * radius;
    }
    let dir: Dir | null = null;
    if (len > DEAD_ZONE) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    input.externalDir = dir;
    setState({ ox, oy, kx: dx, ky: dy });
  };

  const onDown = (e: PointerEvent) => {
    if (pointer.current !== null) return;
    e.preventDefault();
    pointer.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = zoneRef.current!.getBoundingClientRect();
    const ox = Math.min(Math.max(e.clientX - rect.left, radius), rect.width - radius);
    const oy = Math.min(Math.max(e.clientY - rect.top, radius), rect.height - radius);
    update(e, ox, oy);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current || !state) return;
    update(e, state.ox, state.oy);
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    input.externalDir = null;
    setState(null);
  };

  const idle = !state;
  return (
    <div
      ref={zoneRef}
      class="joystick-zone"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div
        class="joystick-base"
        style={{
          width: `${radius * 2}px`,
          height: `${radius * 2}px`,
          left: idle ? '50%' : `${state.ox}px`,
          top: idle ? '50%' : `${state.oy}px`,
          opacity: idle ? opacity * 0.7 : opacity + 0.2,
        }}
      >
        <div
          class="joystick-knob"
          style={{
            width: `${radius * 0.9}px`,
            height: `${radius * 0.9}px`,
            transform: `translate(calc(-50% + ${state?.kx ?? 0}px), calc(-50% + ${state?.ky ?? 0}px))`,
          }}
        />
      </div>
    </div>
  );
}

export function FireButton({ input, size, opacity }: Props) {
  const [down, setDown] = useState(false);
  const pointer = useRef<number | null>(null);
  useEffect(
    () => () => {
      input.externalFire = false;
    },
    [input],
  );
  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    pointer.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    input.externalFire = true;
    input.pulse('fire');
    setDown(true);
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    input.externalFire = false;
    setDown(false);
  };
  const d = 92 * size;
  return (
    <button
      type="button"
      class={down ? 'fire-btn fire-btn--down' : 'fire-btn'}
      style={{
        width: `${d}px`,
        height: `${d}px`,
        opacity: down ? Math.min(1, opacity + 0.3) : opacity + 0.1,
      }}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={t('hud.fire')}
    >
      <svg viewBox="0 0 24 24" width="44%" height="44%" aria-hidden="true">
        <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
        <path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" stroke-width="2" />
      </svg>
    </button>
  );
}
