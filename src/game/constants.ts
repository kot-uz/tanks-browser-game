/** Размер клетки поля в логических единицах. */
export const TILE = 16;
/** Поле - 13×13 клеток. */
export const FIELD_TILES = 13;
export const FIELD_SIZE = TILE * FIELD_TILES;
/** Субклетка карты (четверть клетки) - минимальная единица разрушения. */
export const CELL = 8;
/** Карта - 26×26 субклеток. */
export const GRID = FIELD_SIZE / CELL;
/** Размер танка. */
export const TANK_SIZE = 16;
/** Размер снаряда. */
export const SHELL_SIZE = 4;

/** Шаг симуляции. */
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

/** Позиции (левый верхний угол) появления врагов. */
export const ENEMY_SPAWNS: readonly (readonly [number, number])[] = [
  [0, 0],
  [6 * TILE, 0],
  [12 * TILE, 0],
];
/** Позиции появления игроков. */
export const PLAYER_SPAWNS: readonly (readonly [number, number])[] = [
  [4 * TILE, 12 * TILE],
  [8 * TILE, 12 * TILE],
];
/** Штаб. */
export const BASE_POS: readonly [number, number] = [6 * TILE, 12 * TILE];
