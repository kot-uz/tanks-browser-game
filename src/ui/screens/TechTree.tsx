import { useRef, useState } from 'preact/hooks';
import type { Nation } from '../../game/types';
import { loc, num, t } from '../../i18n';
import { NATIONS, TANKS, getTank } from '../../meta/data/tanks';
import type { TankData } from '../../meta/data/types';
import { buildSpec, stockConfig, topConfig } from '../../meta/loadout';
import {
  buyTank,
  modulesOf,
  researchTank,
  selectTank,
  tankState,
  xpForTank,
  type TankState,
} from '../../meta/techtree';
import {
  ClassBadge,
  CreditsIcon,
  TankPreview,
  TopBar,
  XpIcon,
  errorText,
  roman,
  showToast,
} from '../common';
import type { Navigate } from '../routes';
import { updateProfile, useStore } from '../store';
import { StatsTable } from './Hangar';

const COL_W = 176;
const ROW_H = 104;
const NODE_W = 150;
const NODE_H = 78;
const PAD = 16;

function nodePos(tank: TankData) {
  return { x: PAD + (tank.tier - 1) * COL_W, y: PAD + tank.row * ROW_H };
}

function TankDialog({ tank, onClose, go }: { tank: TankData; onClose: () => void; go: Navigate }) {
  const { profile } = useStore();
  const state = tankState(profile, tank);
  const xp = xpForTank(profile, tank);
  const cfg = profile.tanks[tank.id]?.config ?? stockConfig(tank);
  const spec = buildSpec(tank, cfg);
  const top = buildSpec(tank, topConfig(tank));
  const parentNeeds = tank.parents
    .map((p) => {
      const parent = getTank(p.tank);
      const mods = modulesOf(parent, p.via);
      const m = mods[mods.length - 1];
      return m ? `${loc(parent.name)}: ${loc(m.name)}` : loc(parent.name);
    })
    .join('; ');

  const doResearch = () => {
    const r = updateProfile((p) => researchTank(p, tank.id));
    if (!r.ok) showToast(errorText(r.error));
  };
  const doBuy = () => {
    const r = updateProfile((p) => buyTank(p, tank.id));
    if (!r.ok) showToast(errorText(r.error));
  };
  const doSelect = () => {
    updateProfile((p) => selectTank(p, tank.id));
    go({ name: 'hangar' });
  };

  return (
    <div class="overlay" onClick={onClose}>
      <div class="dialog dialog--wide" onClick={(e) => e.stopPropagation()}>
        <div class="hangar__head">
          <TankPreview spec={spec} size={96} />
          <div>
            <h2 class="hangar__name">
              {roman(tank.tier)} {loc(tank.name)}
            </h2>
            <div class="hangar__meta">
              <ClassBadge cls={tank.cls} /> {t(`class.${tank.cls}`)} · {t(`nation.${tank.nation}`)}
            </div>
          </div>
        </div>
        <p class="hangar__desc">{loc(tank.description)}</p>
        <StatsTable stats={state === 'owned' ? spec.stats : top.stats} />
        {state === 'locked' && <p class="hint">{t('tree.needParent', { module: parentNeeds })}</p>}
        {state === 'available' && (
          <p class="hint">
            {t('tree.researchCost')}: <XpIcon /> {num(tank.xp)} ({num(xp)})
          </p>
        )}
        {(state === 'researched' || state === 'available') && tank.price > 0 && (
          <p class="hint">
            {t('tree.price')}: <CreditsIcon /> {num(tank.price)}
          </p>
        )}
        <div class="row-buttons">
          <button type="button" class="btn btn--secondary" onClick={onClose}>
            {t('common.close')}
          </button>
          {state === 'available' && (
            <button
              type="button"
              class="btn btn--research"
              disabled={xp < tank.xp}
              onClick={doResearch}
            >
              {t('common.research')}
            </button>
          )}
          {state === 'researched' && (
            <button
              type="button"
              class="btn"
              disabled={profile.credits < tank.price}
              onClick={doBuy}
            >
              {t('common.buy')}
            </button>
          )}
          {state === 'owned' && (
            <button type="button" class="btn" onClick={doSelect}>
              {t('hangar.select')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const STATE_LABEL: Record<
  TankState,
  'tree.owned' | 'tree.researched' | 'tree.available' | 'common.locked'
> = {
  owned: 'tree.owned',
  researched: 'tree.researched',
  available: 'tree.available',
  locked: 'common.locked',
};

export function TechTree({ go, nation: initial }: { go: Navigate; nation?: Nation }) {
  const { profile } = useStore();
  const [nation, setNation] = useState<Nation>(initial ?? 'ussr');
  const [zoom, setZoom] = useState(1);
  const [open, setOpen] = useState<TankData | null>(null);
  const tanks = TANKS.filter((tk) => tk.nation === nation);
  const width = PAD * 2 + 5 * COL_W + NODE_W;
  const height = PAD * 2 + 3 * ROW_H + NODE_H;
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const onPointerDown = (e: PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom };
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      setZoom(Math.max(0.5, Math.min(1.6, (pinch.current.z * d) / pinch.current.d)));
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  return (
    <main class="page">
      <TopBar title={t('tree.title')} onBack={() => go({ name: 'menu' })} />
      <div class="tree-toolbar">
        <div class="tabs">
          {NATIONS.map((n) => (
            <button
              key={n}
              type="button"
              class={n === nation ? 'tab tab--active' : 'tab'}
              onClick={() => setNation(n)}
            >
              {t(`nation.${n}`)}
            </button>
          ))}
        </div>
        <div class="zoom">
          <button
            type="button"
            class="icon-btn"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))}
          >
            −
          </button>
          <button
            type="button"
            class="icon-btn"
            onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))}
          >
            +
          </button>
        </div>
      </div>
      <div
        class="tree-scroll"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => {
          if (!e.ctrlKey) return;
          e.preventDefault();
          setZoom((z) => Math.max(0.5, Math.min(1.6, z - e.deltaY * 0.002)));
        }}
      >
        <div
          class="tree-canvas"
          style={{ width: `${width * zoom}px`, height: `${height * zoom}px` }}
        >
          <div
            class="tree-inner"
            style={{ width: `${width}px`, height: `${height}px`, transform: `scale(${zoom})` }}
          >
            <svg class="tree-lines" width={width} height={height} aria-hidden="true">
              {tanks.flatMap((tk) =>
                tk.parents.map((par) => {
                  const parent = getTank(par.tank);
                  const a = nodePos(parent);
                  const b = nodePos(tk);
                  const x1 = a.x + NODE_W;
                  const y1 = a.y + NODE_H / 2;
                  const x2 = b.x;
                  const y2 = b.y + NODE_H / 2;
                  const mid = (x1 + x2) / 2;
                  const active = tankState(profile, tk) !== 'locked';
                  return (
                    <path
                      key={`${par.tank}-${tk.id}`}
                      d={`M${x1} ${y1} C${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                      class={active ? 'tree-line tree-line--active' : 'tree-line'}
                    />
                  );
                }),
              )}
            </svg>
            {tanks.map((tk) => {
              const pos = nodePos(tk);
              const state = tankState(profile, tk);
              const cfg = profile.tanks[tk.id]?.config ?? stockConfig(tk);
              return (
                <button
                  key={tk.id}
                  type="button"
                  class={`tree-node tree-node--${state}${tk.id === profile.currentTank ? ' tree-node--current' : ''}`}
                  style={{
                    left: `${pos.x}px`,
                    top: `${pos.y}px`,
                    width: `${NODE_W}px`,
                    height: `${NODE_H}px`,
                  }}
                  onClick={() => setOpen(tk)}
                >
                  <TankPreview spec={buildSpec(tk, cfg)} size={40} />
                  <span class="tree-node__text">
                    <span class="tree-node__name">
                      {roman(tk.tier)} {loc(tk.name)}
                    </span>
                    <span class="tree-node__meta">
                      <ClassBadge cls={tk.cls} /> {t(STATE_LABEL[state])}
                    </span>
                    {state === 'available' && (
                      <span class="tree-node__cost">
                        <XpIcon /> {num(tk.xp)}
                      </span>
                    )}
                    {state === 'researched' && (
                      <span class="tree-node__cost">
                        <CreditsIcon /> {num(tk.price)}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {open && <TankDialog tank={open} onClose={() => setOpen(null)} go={go} />}
    </main>
  );
}
