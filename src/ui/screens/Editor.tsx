import { useEffect, useRef, useState } from 'preact/hooks';
import {
  BASE_POS,
  CELL,
  ENEMY_SPAWNS,
  FIELD_SIZE,
  GRID,
  PLAYER_SPAWNS,
  TANK_SIZE,
} from '../../game/constants';
import {
  T_BRICK,
  T_EMPTY,
  T_FOREST,
  T_ICE,
  T_STEEL,
  T_WATER,
  TileMap,
  parseMap,
  prepareMap,
  serializeMap,
  type Terrain,
} from '../../game/map';
import { t } from '../../i18n';
import { isPlayable } from '../../levels/maps';
import { decodeMapCode, encodeMapCode } from '../../levels/mapcode';
import type { CustomMap } from '../../meta/profile';
import { drawForest, drawStaticTerrain, drawWater } from '../../render/terrain';
import { TopBar, showToast } from '../common';
import type { Navigate } from '../routes';
import { updateProfile, useStore } from '../store';

const BRUSHES: { terrain: Terrain; key: string; color: string }[] = [
  { terrain: T_BRICK, key: 'terrain.brick', color: '#b5562f' },
  { terrain: T_STEEL, key: 'terrain.steel', color: '#9aa3ad' },
  { terrain: T_WATER, key: 'terrain.water', color: '#2f6fb5' },
  { terrain: T_FOREST, key: 'terrain.forest', color: '#3f8a3a' },
  { terrain: T_ICE, key: 'terrain.ice', color: '#cfe7f2' },
  { terrain: T_EMPTY, key: 'terrain.empty', color: '#1e232c' },
];

function blankMap(): Uint8Array {
  return prepareMap(new Uint8Array(GRID * GRID));
}

function newId(): string {
  return `m${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/** Клетки, которые нельзя закрашивать: точки появления и штаб. */
function isReserved(cx: number, cy: number): boolean {
  const px = cx * CELL;
  const py = cy * CELL;
  const inBox = ([x, y]: readonly [number, number] | readonly number[]) =>
    px >= (x as number) &&
    px < (x as number) + TANK_SIZE &&
    py >= (y as number) &&
    py < (y as number) + TANK_SIZE;
  return [...ENEMY_SPAWNS, ...PLAYER_SPAWNS, BASE_POS].some(inBox);
}

export function Editor({ go }: { go: Navigate }) {
  const { profile } = useStore();
  const [cells, setCells] = useState<Uint8Array>(blankMap);
  const [name, setName] = useState('');
  const [id, setId] = useState<string | null>(null);
  const [brush, setBrush] = useState<Terrain>(T_BRICK);
  const [size, setSize] = useState<1 | 2>(2);
  const [codeDialog, setCodeDialog] = useState<null | { mode: 'export' | 'import'; text: string }>(
    null,
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painting = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scale = canvas.width / FIELD_SIZE;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const map = new TileMap(cells);
    drawStaticTerrain(ctx, map);
    drawWater(ctx, map, 0);
    drawForest(ctx, map);
    // Метки зарезервированных зон.
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    for (const [x, y] of ENEMY_SPAWNS) {
      ctx.strokeStyle = '#ff7b70';
      ctx.strokeRect(x + 0.5, y + 0.5, TANK_SIZE - 1, TANK_SIZE - 1);
    }
    for (const [x, y] of PLAYER_SPAWNS) {
      ctx.strokeStyle = '#9fd36b';
      ctx.strokeRect(x + 0.5, y + 0.5, TANK_SIZE - 1, TANK_SIZE - 1);
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#f3c64a';
    ctx.beginPath();
    ctx.arc(BASE_POS[0] + 8, BASE_POS[1] + 8, 5, 0, Math.PI * 2);
    ctx.fill();
    // Сетка тайлов.
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    for (let i = 0; i <= FIELD_SIZE; i += CELL * 2) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i, FIELD_SIZE);
      ctx.moveTo(0, i);
      ctx.lineTo(FIELD_SIZE, i);
    }
    ctx.stroke();
  }, [cells]);

  const paintAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const gx = Math.floor(((clientX - r.left) / r.width) * GRID);
    const gy = Math.floor(((clientY - r.top) / r.height) * GRID);
    if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) return;
    const x0 = size === 2 ? gx - (gx % 2) : gx;
    const y0 = size === 2 ? gy - (gy % 2) : gy;
    setCells((prev) => {
      let changed = false;
      const next = new Uint8Array(prev);
      for (let y = y0; y < y0 + size; y++) {
        for (let x = x0; x < x0 + size; x++) {
          if (isReserved(x, y) || next[y * GRID + x] === brush) continue;
          next[y * GRID + x] = brush;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

  const onDown = (e: PointerEvent) => {
    painting.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    paintAt(e.clientX, e.clientY);
  };
  const onMove = (e: PointerEvent) => {
    if (painting.current) paintAt(e.clientX, e.clientY);
  };
  const onUp = () => {
    painting.current = false;
  };

  const validate = (): Uint8Array | null => {
    const prepared = prepareMap(cells);
    if (!isPlayable(prepared)) {
      showToast(t('editor.invalid'));
      return null;
    }
    return prepared;
  };

  const save = (): CustomMap | null => {
    const prepared = validate();
    if (!prepared) return null;
    const map: CustomMap = {
      id: id ?? newId(),
      name: name.trim() || t('editor.untitled'),
      rows: serializeMap(prepared),
      updatedAt: Date.now(),
    };
    updateProfile((p) => {
      const rest = p.customMaps.filter((m) => m.id !== map.id);
      p.customMaps = [map, ...rest];
    });
    setId(map.id);
    setCells(prepared);
    showToast(t('editor.saved'));
    return map;
  };

  const play = () => {
    const map = save();
    if (map)
      go({
        name: 'battle',
        launch: { mode: 'custom', customMap: map, tanks: [profile.currentTank] },
      });
  };

  const load = (m: CustomMap) => {
    try {
      setCells(parseMap(m.rows));
      setName(m.name);
      setId(m.id);
    } catch {
      showToast(t('settings.importError'));
    }
  };

  const remove = (mapId: string) => {
    updateProfile((p) => {
      p.customMaps = p.customMaps.filter((m) => m.id !== mapId);
    });
    if (mapId === id) setId(null);
  };

  const exportCode = () => {
    const code = encodeMapCode(prepareMap(cells));
    setCodeDialog({ mode: 'export', text: code });
    void navigator.clipboard?.writeText(code).then(
      () => showToast(t('editor.copied')),
      () => undefined,
    );
  };

  const importCode = (text: string) => {
    try {
      setCells(prepareMap(decodeMapCode(text)));
      setId(null);
      setCodeDialog(null);
    } catch {
      showToast(t('settings.importError'));
    }
  };

  return (
    <main class="page">
      <TopBar title={t('editor.title')} onBack={() => go({ name: 'menu' })} />
      <div class="page__content editor">
        <div class="editor__field">
          <canvas
            ref={canvasRef}
            class="editor__canvas"
            width={FIELD_SIZE * 3}
            height={FIELD_SIZE * 3}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
        </div>
        <div class="editor__side">
          <section class="panel">
            <h3>{t('editor.brush')}</h3>
            <div class="brushes">
              {BRUSHES.map((b) => (
                <button
                  key={b.terrain}
                  type="button"
                  class={brush === b.terrain ? 'brush brush--active' : 'brush'}
                  onClick={() => setBrush(b.terrain)}
                >
                  <span class="brush__swatch" style={{ background: b.color }} />
                  {t(b.key as 'terrain.brick')}
                </button>
              ))}
            </div>
            <h3>{t('editor.brushSize')}</h3>
            <div class="chip-list">
              <button
                type="button"
                class={size === 1 ? 'chip chip--active' : 'chip'}
                onClick={() => setSize(1)}
              >
                {t('editor.half')}
              </button>
              <button
                type="button"
                class={size === 2 ? 'chip chip--active' : 'chip'}
                onClick={() => setSize(2)}
              >
                {t('editor.full')}
              </button>
            </div>
          </section>
          <section class="panel">
            <label class="setting">
              <span>{t('editor.name')}</span>
              <input
                class="text-input"
                value={name}
                maxLength={32}
                placeholder={t('editor.untitled')}
                onInput={(e) => setName((e.target as HTMLInputElement).value)}
              />
            </label>
            <div class="row-buttons">
              <button type="button" class="btn" onClick={play}>
                {t('editor.play')}
              </button>
              <button type="button" class="btn btn--secondary" onClick={save}>
                {t('editor.save')}
              </button>
              <button
                type="button"
                class="btn btn--secondary"
                onClick={() => {
                  setCells(blankMap());
                  setId(null);
                  setName('');
                }}
              >
                {t('editor.new')}
              </button>
              <button type="button" class="btn btn--secondary" onClick={exportCode}>
                {t('editor.export')}
              </button>
              <button
                type="button"
                class="btn btn--secondary"
                onClick={() => setCodeDialog({ mode: 'import', text: '' })}
              >
                {t('editor.import')}
              </button>
            </div>
          </section>
          <section class="panel">
            <h3>{t('editor.myMaps')}</h3>
            {profile.customMaps.length === 0 && <p class="hint">{t('editor.noMaps')}</p>}
            {profile.customMaps.map((m) => (
              <div key={m.id} class={m.id === id ? 'map-row map-row--active' : 'map-row'}>
                <button type="button" class="map-row__name" onClick={() => load(m)}>
                  {m.name}
                </button>
                <button
                  type="button"
                  class="icon-btn"
                  aria-label={t('editor.delete')}
                  onClick={() => remove(m.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>
      {codeDialog && (
        <div class="overlay" onClick={() => setCodeDialog(null)}>
          <div class="dialog dialog--wide" onClick={(e) => e.stopPropagation()}>
            <p>{codeDialog.mode === 'export' ? t('editor.export') : t('editor.importPrompt')}</p>
            <textarea
              class="code-area"
              value={codeDialog.text}
              readOnly={codeDialog.mode === 'export'}
              onFocus={(e) =>
                codeDialog.mode === 'export' && (e.target as HTMLTextAreaElement).select()
              }
              onInput={(e) =>
                setCodeDialog({ ...codeDialog, text: (e.target as HTMLTextAreaElement).value })
              }
            />
            <div class="row-buttons">
              <button type="button" class="btn btn--secondary" onClick={() => setCodeDialog(null)}>
                {t('common.close')}
              </button>
              {codeDialog.mode === 'import' && (
                <button type="button" class="btn" onClick={() => importCode(codeDialog.text)}>
                  {t('editor.import')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
