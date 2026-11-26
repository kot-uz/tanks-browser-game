import { BASE_POS, CELL, ENEMY_SPAWNS, FIELD_TILES, GRID, PLAYER_SPAWNS } from '../game/constants';
import {
  T_BRICK,
  T_EMPTY,
  T_FOREST,
  T_ICE,
  T_STEEL,
  T_WATER,
  TileMap,
  prepareMap,
  type Terrain,
} from '../game/map';
import { UNREACHABLE, computeFlow, flowAt } from '../game/pathing';
import { Rng } from '../game/rng';

/**
 * Карта по клеткам 13×13. Символы: . пусто, B кирпич, S бетон, W вода, F лес, I лёд,
 * u/d/l/r - половинки кирпича (верх/низ/лево/право), U/D/L/R - половинки бетона.
 */
export function expandTileMap(rows: readonly string[]): Uint8Array {
  if (rows.length !== FIELD_TILES) throw new Error('Tile map must have 13 rows');
  const cells = new Uint8Array(GRID * GRID);
  const put = (cx: number, cy: number, t: Terrain) => {
    cells[cy * GRID + cx] = t;
  };
  rows.forEach((row, ty) => {
    if (row.length !== FIELD_TILES) throw new Error(`Tile map row ${ty} must have 13 chars`);
    for (let tx = 0; tx < FIELD_TILES; tx++) {
      const ch = row[tx] ?? '.';
      const full: Record<string, Terrain> = {
        B: T_BRICK,
        S: T_STEEL,
        W: T_WATER,
        F: T_FOREST,
        I: T_ICE,
      };
      const x = tx * 2;
      const y = ty * 2;
      const f = full[ch];
      if (f !== undefined) {
        put(x, y, f);
        put(x + 1, y, f);
        put(x, y + 1, f);
        put(x + 1, y + 1, f);
        continue;
      }
      const lower = ch.toLowerCase();
      const mat = ch === lower ? T_BRICK : T_STEEL;
      if (lower === 'u') {
        put(x, y, mat);
        put(x + 1, y, mat);
      } else if (lower === 'd') {
        put(x, y + 1, mat);
        put(x + 1, y + 1, mat);
      } else if (lower === 'l') {
        put(x, y, mat);
        put(x, y + 1, mat);
      } else if (lower === 'r') {
        put(x + 1, y, mat);
        put(x + 1, y + 1, mat);
      }
    }
  });
  return cells;
}

export type MapTheme = 'training' | 'border' | 'steppe' | 'winter' | 'river' | 'city';

interface ThemeWeights {
  brick: number;
  steel: number;
  water: number;
  forest: number;
  ice: number;
  density: number;
}

const THEMES: Record<MapTheme, ThemeWeights> = {
  training: { brick: 10, steel: 0.6, water: 0, forest: 1, ice: 0, density: 0.42 },
  border: { brick: 9, steel: 1.2, water: 0.6, forest: 2, ice: 0, density: 0.45 },
  steppe: { brick: 7, steel: 1.2, water: 0.5, forest: 3.5, ice: 0, density: 0.4 },
  winter: { brick: 7, steel: 1.5, water: 0.3, forest: 1.5, ice: 3, density: 0.42 },
  river: { brick: 7, steel: 1.5, water: 3, forest: 2, ice: 0, density: 0.42 },
  city: { brick: 8, steel: 3, water: 0.3, forest: 0.6, ice: 0.3, density: 0.5 },
};

/** Проверка: все точки появления врагов и игроков связаны со штабом. */
export function isPlayable(cells: Uint8Array): boolean {
  const map = new TileMap(cells);
  const bx = BASE_POS[0] / CELL;
  const by = BASE_POS[1] / CELL;
  const flow = computeFlow(map, [
    [bx, by - 2],
    [bx - 2, by],
    [bx + 2, by],
  ]);
  const points = [...ENEMY_SPAWNS, ...PLAYER_SPAWNS];
  return points.every(([x, y]) => flowAt(flow, x / CELL, y / CELL) < UNREACHABLE);
}

type Stamp = (
  put: (tx: number, ty: number, sub: number, t: Terrain) => void,
  tx: number,
  ty: number,
) => void;

/**
 * Процедурная симметричная карта. Детерминирована: одно зерно - одна карта.
 * Строим левую половину и зеркалим вправо.
 */
export function generateMap(seed: number, theme: MapTheme): Uint8Array {
  const w = THEMES[theme];
  for (let attempt = 0; attempt < 30; attempt++) {
    const rng = new Rng(seed + attempt * 7919);
    const cells = new Uint8Array(GRID * GRID);
    const set = (cx: number, cy: number, t: Terrain) => {
      if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) return;
      cells[cy * GRID + cx] = t;
      cells[cy * GRID + (GRID - 1 - cx)] = t;
    };
    // sub: битовая маска четвертей клетки (1 - лв, 2 - пв, 4 - лн, 8 - пн).
    const put = (tx: number, ty: number, sub: number, t: Terrain) => {
      const x = tx * 2;
      const y = ty * 2;
      if (sub & 1) set(x, y, t);
      if (sub & 2) set(x + 1, y, t);
      if (sub & 4) set(x, y + 1, t);
      if (sub & 8) set(x + 1, y + 1, t);
    };
    const material = (): Terrain =>
      rng.weighted<Terrain>(
        [T_BRICK, T_STEEL, T_WATER, T_FOREST, T_ICE],
        [w.brick, w.steel, w.water, w.forest, w.ice],
      );

    const stamps: Stamp[] = [
      // Полная клетка.
      (p, tx, ty) => p(tx, ty, 15, material()),
      // Вертикальная колонна 1×2..4.
      (p, tx, ty) => {
        const m = material();
        const len = 2 + rng.int(3);
        for (let i = 0; i < len; i++) p(tx, ty + i, 15, m === T_WATER ? T_BRICK : m);
      },
      // Горизонтальная стенка из половинок.
      (p, tx, ty) => {
        const m = rng.chance(0.8) ? T_BRICK : T_STEEL;
        const len = 2 + rng.int(3);
        const sub = rng.chance(0.5) ? 3 : 12;
        for (let i = 0; i < len; i++) p(tx + i, ty, sub, m);
      },
      // Квадрат 2×2 из материала (лес, вода, лёд).
      (p, tx, ty) => {
        const m = rng.weighted<Terrain>(
          [T_FOREST, T_WATER, T_ICE, T_BRICK],
          [w.forest, w.water, w.ice, 1],
        );
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) p(tx + i, ty + j, 15, m);
      },
      // «Г»-образный угол.
      (p, tx, ty) => {
        p(tx, ty, 15, T_BRICK);
        p(tx + 1, ty, 3, T_BRICK);
        p(tx, ty + 1, 5, T_BRICK);
      },
      // Бетонная точка внутри кирпича.
      (p, tx, ty) => {
        p(tx, ty, 15, T_BRICK);
        p(tx, ty, rng.pick([1, 2, 4, 8]), T_STEEL);
      },
    ];

    const target = Math.round(7 * 11 * w.density * 0.72);
    for (let i = 0; i < target; i++) {
      const tx = rng.int(7);
      const ty = 1 + rng.int(10);
      rng.pick(stamps)(put, tx, ty);
    }
    // Центральная колонна (не зеркалится, клетка 6).
    if (rng.chance(0.6)) {
      const m = rng.chance(0.75) ? T_BRICK : T_STEEL;
      const y0 = 3 + rng.int(4);
      const len = 2 + rng.int(3);
      for (let ty = y0; ty < y0 + len; ty++) {
        for (const cx of [12, 13]) {
          cells[ty * 2 * GRID + cx] = m;
          cells[(ty * 2 + 1) * GRID + cx] = m;
        }
      }
    }
    // Нижний ряд у штаба оставляем проходимым (кроме кольца).
    for (let cx = 0; cx < GRID; cx++) {
      for (const cy of [GRID - 2, GRID - 1]) {
        const t = cells[cy * GRID + cx];
        if (t === T_STEEL || t === T_WATER) cells[cy * GRID + cx] = T_BRICK;
      }
    }
    const prepared = prepareMap(cells);
    if (isPlayable(prepared)) return prepared;
  }
  // Запасной вариант: простая карта.
  return prepareMap(new Uint8Array(GRID * GRID).fill(T_EMPTY));
}

/** Карта первого уровня - нарисована вручную. */
export const HANDMADE_MAPS: Record<number, readonly string[]> = {
  1: [
    '.............',
    '.B.B.B.B.B.B.',
    '.B.B.B.B.B.B.',
    '.B.B.BSB.B.B.',
    '.B.B.....B.B.',
    '.....B.B.....',
    'B.BB.....BB.B',
    'S....B.B....S',
    '.B.B.BBB.B.B.',
    '.B.B.B.B.B.B.',
    '.B.B.....B.B.',
    '.B.........B.',
    '.............',
  ],
  2: [
    '.............',
    '..SS..B..SS..',
    '.B..B.B.B..B.',
    '.B..B...B..B.',
    '.FF.BBuBB.FF.',
    '.FF.......FF.',
    '.BBuB.S.BuBB.',
    '.....B.B.....',
    'SS.B.....B.SS',
    '...B.BBB.B...',
    '.B...B.B...B.',
    '.B.B.....B.B.',
    '.............',
  ],
};

export function handmadeMap(n: number): Uint8Array | null {
  const rows = HANDMADE_MAPS[n];
  return rows ? prepareMap(expandTileMap(rows)) : null;
}
