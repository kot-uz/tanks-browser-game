import { BASE_POS, CELL, ENEMY_SPAWNS, GRID, PLAYER_SPAWNS, TANK_SIZE } from './constants';

export const T_EMPTY = 0;
export const T_BRICK = 1;
export const T_STEEL = 2;
export const T_WATER = 3;
export const T_FOREST = 4;
export const T_ICE = 5;
/** Повреждённый кирпич: ещё одно попадание - и разрушен. */
export const T_BRICK_DMG = 6;
export type Terrain = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const CHAR_TO_TERRAIN: Record<string, Terrain> = {
  '.': T_EMPTY,
  B: T_BRICK,
  S: T_STEEL,
  W: T_WATER,
  F: T_FOREST,
  I: T_ICE,
  b: T_BRICK_DMG,
};
const TERRAIN_TO_CHAR = ['.', 'B', 'S', 'W', 'F', 'I', 'b'] as const;

export function isBrick(t: number): boolean {
  return t === T_BRICK || t === T_BRICK_DMG;
}

export function blocksTank(t: number): boolean {
  return t === T_BRICK || t === T_BRICK_DMG || t === T_STEEL || t === T_WATER;
}

export function blocksShell(t: number): boolean {
  return t === T_BRICK || t === T_BRICK_DMG || t === T_STEEL;
}

/** Карта 26×26 субклеток. */
export class TileMap {
  readonly cells: Uint8Array;
  /** Растёт при каждом изменении - рендер по нему понимает, что пора перерисовать слой. */
  version = 0;

  constructor(cells?: Uint8Array) {
    this.cells = cells ? new Uint8Array(cells) : new Uint8Array(GRID * GRID);
  }

  get(cx: number, cy: number): number {
    if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) return T_STEEL;
    return this.cells[cy * GRID + cx] ?? T_EMPTY;
  }

  set(cx: number, cy: number, t: Terrain): void {
    if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) return;
    const i = cy * GRID + cx;
    if (this.cells[i] !== t) {
      this.cells[i] = t;
      this.version++;
    }
  }

  /** Есть ли в прямоугольнике (логические единицы) клетка, удовлетворяющая условию. */
  anyInRect(x: number, y: number, w: number, h: number, test: (t: number) => boolean): boolean {
    const x0 = Math.floor(x / CELL);
    const y0 = Math.floor(y / CELL);
    const x1 = Math.ceil((x + w) / CELL) - 1;
    const y1 = Math.ceil((y + h) / CELL) - 1;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (test(this.get(cx, cy))) return true;
      }
    }
    return false;
  }

  terrainAtPoint(x: number, y: number): number {
    return this.get(Math.floor(x / CELL), Math.floor(y / CELL));
  }
}

export function parseMap(rows: readonly string[]): Uint8Array {
  if (rows.length !== GRID) throw new Error(`Map must have ${GRID} rows, got ${rows.length}`);
  const cells = new Uint8Array(GRID * GRID);
  rows.forEach((row, y) => {
    if (row.length !== GRID) throw new Error(`Map row ${y} must have ${GRID} chars`);
    for (let x = 0; x < GRID; x++) {
      const t = CHAR_TO_TERRAIN[row[x] ?? '.'];
      if (t === undefined) throw new Error(`Unknown map char "${row[x]}" at ${x},${y}`);
      cells[y * GRID + x] = t;
    }
  });
  return cells;
}

export function serializeMap(cells: Uint8Array): string[] {
  const rows: string[] = [];
  for (let y = 0; y < GRID; y++) {
    let row = '';
    for (let x = 0; x < GRID; x++) row += TERRAIN_TO_CHAR[cells[y * GRID + x] ?? 0] ?? '.';
    rows.push(row);
  }
  return rows;
}

/** Клетки вокруг штаба (кольцо укрепления). */
export function baseRingCells(): [number, number][] {
  const bx = BASE_POS[0] / CELL;
  const by = BASE_POS[1] / CELL;
  const cells: [number, number][] = [];
  for (let y = by - 1; y <= by + 1; y++) {
    for (let x = bx - 1; x <= bx + 2; x++) {
      if (y >= GRID) continue;
      const insideBase = x >= bx && x <= bx + 1 && y >= by;
      if (!insideBase) cells.push([x, y]);
    }
  }
  return cells;
}

/** Освобождает обязательные зоны: точки появления, штаб, и ставит кирпичное кольцо вокруг штаба. */
export function prepareMap(cells: Uint8Array): Uint8Array {
  const out = new Uint8Array(cells);
  const clear = (px: number, py: number) => {
    for (let y = py / CELL; y < (py + TANK_SIZE) / CELL; y++) {
      for (let x = px / CELL; x < (px + TANK_SIZE) / CELL; x++) out[y * GRID + x] = T_EMPTY;
    }
  };
  ENEMY_SPAWNS.forEach(([x, y]) => clear(x, y));
  PLAYER_SPAWNS.forEach(([x, y]) => clear(x, y));
  clear(BASE_POS[0], BASE_POS[1]);
  for (const [x, y] of baseRingCells()) out[y * GRID + x] = T_BRICK;
  return out;
}
