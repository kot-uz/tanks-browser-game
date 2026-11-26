import type { Battle } from './battle';
import { BASE_POS, CELL, DT, TANK_SIZE, TILE } from './constants';
import type { Tank } from './entities';
import { isBrick } from './map';
import { UNREACHABLE, flowAt } from './pathing';
import { DX, DY, type Dir } from './types';

const DIRS: readonly Dir[] = [0, 1, 2, 3];

function aligned(v: number): boolean {
  return Math.abs(v - Math.round(v / CELL) * CELL) < 0.02;
}

/** Направление по полю расстояний (к минимуму). */
function flowDir(flow: Int32Array, t: Tank): Dir | null {
  const cx = Math.round(t.x / CELL);
  const cy = Math.round(t.y / CELL);
  let best: Dir | null = null;
  let bestD = flowAt(flow, cx, cy);
  for (const d of DIRS) {
    const v = flowAt(flow, cx + (DX[d] as number), cy + (DY[d] as number));
    if (v < bestD) {
      bestD = v;
      best = d;
    }
  }
  return bestD >= UNREACHABLE ? null : best;
}

/** Цель на линии огня впереди танка (в пределах полосы ±6 единиц). */
function targetAhead(b: Battle, t: Tank): boolean {
  const cx = t.x + TANK_SIZE / 2;
  const cy = t.y + TANK_SIZE / 2;
  const inLine = (x: number, y: number) => {
    const dx = x - cx;
    const dy = y - cy;
    switch (t.dir) {
      case 0:
        return dy < 0 && Math.abs(dx) < 6;
      case 2:
        return dy > 0 && Math.abs(dx) < 6;
      case 1:
        return dx > 0 && Math.abs(dy) < 6;
      default:
        return dx < 0 && Math.abs(dy) < 6;
    }
  };
  for (const p of b.players) {
    const pt = b.tankById(p.tankId);
    if (pt && pt.smokeLeft <= 0 && inLine(pt.x + 8, pt.y + 8)) return true;
  }
  // Штаб замечают только вблизи (до 6 клеток) и не самые простые враги.
  const bx = BASE_POS[0] + 8;
  const by = BASE_POS[1] + 8;
  const near = Math.abs(bx - cx) + Math.abs(by - cy) < 6 * TILE;
  return b.baseAlive && t.ai !== null && t.ai.level > 0 && near && inLine(bx, by);
}

function brickAhead(b: Battle, t: Tank): boolean {
  const dx = DX[t.dir] as number;
  const dy = DY[t.dir] as number;
  const x = t.x + (dx > 0 ? TANK_SIZE : dx < 0 ? -2 : 0);
  const y = t.y + (dy > 0 ? TANK_SIZE : dy < 0 ? -2 : 0);
  const w = dx !== 0 ? 2 : TANK_SIZE;
  const h = dy !== 0 ? 2 : TANK_SIZE;
  return b.map.anyInRect(x, y, w, h, isBrick);
}

function nearestPlayerDist(b: Battle, t: Tank): number {
  let best = Infinity;
  for (const p of b.players) {
    const pt = b.tankById(p.tankId);
    if (!pt || pt.smokeLeft > 0) continue;
    best = Math.min(best, Math.abs(pt.x - t.x) + Math.abs(pt.y - t.y));
  }
  return best;
}

function chooseDir(b: Battle, t: Tank): Dir {
  const ai = t.ai!;
  const rng = b.rng;
  const randomDir = (): Dir => {
    const weights = [1, 2.5, 4, 2.5];
    if (ai.blocked) weights[t.dir] = 0.2;
    return rng.weighted(DIRS, weights);
  };
  if (ai.level === 0) return randomDir();
  // Цель: игрок (если рядом или по настроению) или штаб.
  const huntPlayer =
    nearestPlayerDist(b, t) < (ai.level === 2 ? 8 : 5) * TILE ||
    rng.chance(ai.level === 2 ? 0.5 : 0.35);
  const flow = huntPlayer ? b.playerFlow : b.baseFlow;
  const follow = ai.level === 2 ? 0.8 : 0.55;
  if (rng.chance(follow)) {
    const d = flowDir(flow, t);
    if (d !== null && !(ai.blocked && d === t.dir && rng.chance(0.5))) return d;
  }
  return randomDir();
}

export function updateAi(b: Battle, t: Tank): void {
  const ai = t.ai;
  if (!ai) return;
  if (b.freezeLeft > 0) {
    t.moving = false;
    return;
  }
  ai.thinkLeft -= DT;
  ai.fireLeft -= DT;

  if (ai.blocked || (ai.thinkLeft <= 0 && aligned(t.x) && aligned(t.y))) {
    ai.wantDir = chooseDir(b, t);
    ai.thinkLeft = b.rng.range(0.5, 2.2) / (1 + ai.level * 0.35);
  }

  // ПТ-САУ останавливается, когда цель на линии.
  const sees = targetAhead(b, t);
  const stop = t.spec.cls === 'td' && sees;
  ai.blocked = stop ? false : b.driveTank(t, ai.wantDir);

  if (t.reloadLeft > 0) return;
  let shoot = sees || (ai.blocked && brickAhead(b, t));
  if (!shoot && ai.fireLeft <= 0) {
    shoot = t.spec.cls !== 'td' || b.rng.chance(0.3);
    ai.fireLeft = b.rng.range(0.7, 2.4) / (1 + ai.level * 0.3);
  }
  if (shoot) b.fire(t);
}
