import { GRID } from './constants';
import { T_STEEL, T_WATER, isBrick, type TileMap } from './map';

/** Позиции танка (левая верхняя субклетка 2×2) - 25×25. */
export const POS = GRID - 1;
export const UNREACHABLE = 1 << 30;

function footprintCost(map: TileMap, cx: number, cy: number): number {
  let brick = false;
  for (let y = cy; y <= cy + 1; y++) {
    for (let x = cx; x <= cx + 1; x++) {
      const t = map.get(x, y);
      if (t === T_STEEL || t === T_WATER) return -1;
      if (isBrick(t)) brick = true;
    }
  }
  return brick ? 4 : 1;
}

/**
 * Поле расстояний до целей (алгоритм Дейкстры). Кирпич проходим, но дороже: танк его прострелит.
 * Возвращает массив POS×POS.
 */
export function computeFlow(
  map: TileMap,
  targets: readonly (readonly [number, number])[],
): Int32Array {
  const dist = new Int32Array(POS * POS).fill(UNREACHABLE);
  // Простая очередь с приоритетом на массиве корзин: стоимости маленькие целые.
  const buckets: number[][] = [];
  const push = (d: number, i: number) => {
    (buckets[d] ??= []).push(i);
  };
  for (const [x, y] of targets) {
    if (x < 0 || y < 0 || x >= POS || y >= POS) continue;
    const i = y * POS + x;
    dist[i] = 0;
    push(0, i);
  }
  for (let d = 0; d < buckets.length; d++) {
    const bucket = buckets[d];
    if (!bucket) continue;
    for (let k = 0; k < bucket.length; k++) {
      const i = bucket[k] as number;
      if (dist[i] !== d) continue;
      const cx = i % POS;
      const cy = (i - cx) / POS;
      const cost = Math.max(1, footprintCost(map, cx, cy));
      const neighbors = [
        [cx, cy - 1],
        [cx + 1, cy],
        [cx, cy + 1],
        [cx - 1, cy],
      ] as const;
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || ny < 0 || nx >= POS || ny >= POS) continue;
        const ncost = footprintCost(map, nx, ny);
        if (ncost < 0) continue;
        const ni = ny * POS + nx;
        const nd = d + Math.max(cost, ncost);
        if (nd < (dist[ni] as number)) {
          dist[ni] = nd;
          push(nd, ni);
        }
      }
    }
  }
  return dist;
}

export function flowAt(flow: Int32Array, cx: number, cy: number): number {
  if (cx < 0 || cy < 0 || cx >= POS || cy >= POS) return UNREACHABLE;
  return flow[cy * POS + cx] as number;
}
