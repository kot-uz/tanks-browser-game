import { CELL, FIELD_SIZE, GRID } from '../game/constants';
import { T_BRICK, T_BRICK_DMG, T_FOREST, T_ICE, T_STEEL, T_WATER, type TileMap } from '../game/map';
import { COLORS } from './palette';

/** Небольшой детерминированный шум для вариаций текстуры. */
function noise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function drawGround(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);
  ctx.fillStyle = COLORS.groundDot;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const n = noise(x, y);
      if (n > 0.55) ctx.fillRect(x * CELL + n * 6, y * CELL + (1 - n) * 6, 1.2, 1.2);
    }
  }
}

function drawBrick(ctx: CanvasRenderingContext2D, x: number, y: number, cx: number, cy: number) {
  ctx.fillStyle = COLORS.mortar;
  ctx.fillRect(x, y, CELL, CELL);
  const rows = 2;
  const h = CELL / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r + cy) % 2 === 0 ? 0 : -CELL / 4;
    for (let k = -1; k < 3; k++) {
      const bx = x + offset + k * (CELL / 2);
      const x0 = Math.max(x, bx + 0.35);
      const x1 = Math.min(x + CELL, bx + CELL / 2 - 0.35);
      if (x1 <= x0) continue;
      const n = noise(cx * 4 + k, cy * 2 + r);
      ctx.fillStyle = n > 0.66 ? COLORS.brickLight : n < 0.2 ? COLORS.brickDark : COLORS.brick;
      ctx.fillRect(x0, y + r * h + 0.35, x1 - x0, h - 0.7);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x0, y + r * h + 0.35, x1 - x0, 0.5);
    }
  }
}

function drawDamagedBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cx: number,
  cy: number,
) {
  drawBrick(ctx, x, y, cx, cy);
  // Выбитые куски и трещины.
  ctx.fillStyle = COLORS.ground;
  const n = noise(cx + 11, cy + 7);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 3 + n * 3, y);
  ctx.lineTo(x + 1.5, y + 2.5 + n * 2);
  ctx.lineTo(x, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + CELL, y + CELL);
  ctx.lineTo(x + CELL - 3 - (1 - n) * 3, y + CELL);
  ctx.lineTo(x + CELL - 1.5, y + CELL - 3);
  ctx.lineTo(x + CELL, y + CELL - 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,12,4,0.8)';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 1);
  ctx.lineTo(x + 4, y + 4);
  ctx.lineTo(x + 3.2, y + 6.5);
  ctx.moveTo(x + 4, y + 4);
  ctx.lineTo(x + 6.5, y + 5);
  ctx.stroke();
}

function drawSteel(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = COLORS.steelDark;
  ctx.fillRect(x, y, CELL, CELL);
  ctx.fillStyle = COLORS.steelLight;
  ctx.fillRect(x + 0.4, y + 0.4, CELL - 0.8, CELL - 0.8);
  ctx.fillStyle = COLORS.steel;
  ctx.fillRect(x + 1.1, y + 1.1, CELL - 1.8, CELL - 1.8);
  ctx.fillStyle = COLORS.steelLight;
  ctx.beginPath();
  ctx.arc(x + CELL / 2, y + CELL / 2, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawIce(ctx: CanvasRenderingContext2D, x: number, y: number, cx: number, cy: number) {
  ctx.fillStyle = COLORS.ice;
  ctx.fillRect(x, y, CELL, CELL);
  ctx.strokeStyle = COLORS.iceLight;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  const n = noise(cx, cy) * 4;
  ctx.moveTo(x + n, y + CELL);
  ctx.lineTo(x + n + 3, y + CELL - 3);
  ctx.moveTo(x + n + 2, y + 2);
  ctx.lineTo(x + n + 4.5, y);
  ctx.stroke();
}

/** Статичный слой: земля, кирпич, бетон, лёд (вода и лес рисуются отдельно). */
export function drawStaticTerrain(ctx: CanvasRenderingContext2D, map: TileMap): void {
  drawGround(ctx);
  for (let cy = 0; cy < GRID; cy++) {
    for (let cx = 0; cx < GRID; cx++) {
      const t = map.get(cx, cy);
      const x = cx * CELL;
      const y = cy * CELL;
      if (t === T_BRICK) drawBrick(ctx, x, y, cx, cy);
      else if (t === T_BRICK_DMG) drawDamagedBrick(ctx, x, y, cx, cy);
      else if (t === T_STEEL) drawSteel(ctx, x, y);
      else if (t === T_ICE) drawIce(ctx, x, y, cx, cy);
    }
  }
}

export function drawWater(ctx: CanvasRenderingContext2D, map: TileMap, time: number): void {
  for (let cy = 0; cy < GRID; cy++) {
    for (let cx = 0; cx < GRID; cx++) {
      if (map.get(cx, cy) !== T_WATER) continue;
      const x = cx * CELL;
      const y = cy * CELL;
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.strokeStyle = COLORS.waterLight;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let r = 0; r < 2; r++) {
        const wy = y + 2 + r * 4;
        const phase = time * 2 + cx * 0.9 + cy * 0.5 + r;
        ctx.moveTo(x + 0.5, wy + Math.sin(phase) * 0.6);
        ctx.quadraticCurveTo(
          x + 4,
          wy + Math.sin(phase + 1.5) * 1.2,
          x + 7.5,
          wy + Math.sin(phase + 3) * 0.6,
        );
      }
      ctx.stroke();
    }
  }
}

/** Лес рисуется поверх танков. */
export function drawForest(ctx: CanvasRenderingContext2D, map: TileMap): void {
  for (let cy = 0; cy < GRID; cy++) {
    for (let cx = 0; cx < GRID; cx++) {
      if (map.get(cx, cy) !== T_FOREST) continue;
      const x = cx * CELL;
      const y = cy * CELL;
      ctx.fillStyle = COLORS.forestDark;
      ctx.fillRect(x, y, CELL, CELL);
      const blobs = [
        [2, 2, 2.6],
        [6, 2.5, 2.4],
        [2.5, 6, 2.4],
        [6, 6, 2.6],
      ] as const;
      for (const [bx, by, r] of blobs) {
        const n = noise(cx * 3 + bx, cy * 3 + by);
        ctx.fillStyle = n > 0.5 ? COLORS.forestLight : COLORS.forest;
        ctx.beginPath();
        ctx.arc(x + bx, y + by, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
