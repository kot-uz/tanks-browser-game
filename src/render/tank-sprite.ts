import type { TankVisual } from '../game/types';
import { COLORS, NATION_COLORS } from './palette';

export interface TankDrawOptions {
  visual: TankVisual;
  /** Пройденный путь - сдвигает траки. */
  track: number;
  /** Цвет маркера команды/игрока. */
  marker: string;
  /** Подсветка при попадании (0..1). */
  flash?: number;
  /** Отдача ствола (0..1). */
  recoil?: number;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Рисует танк в локальных координатах: центр (0,0), смотрит вверх (-y), размер 16×16.
 * Вызывающий код делает translate/rotate.
 */
export function drawTank(ctx: CanvasRenderingContext2D, o: TankDrawOptions): void {
  const v = o.visual;
  const c = NATION_COLORS[v.nation];
  const heavy = v.hull === 'heavy';
  const light = v.hull === 'light';
  const hullW = heavy ? 11.5 : light ? 9.5 : 10.5;
  const hullH = heavy ? 15 : light ? 13 : 14;
  const trackW = heavy ? 3.2 : 2.8;

  // Тень.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, -8 + 0.8, -7.6 + 1.2, 16, 15.6, 2);
  ctx.fill();

  // Гусеницы.
  for (const side of [-1, 1]) {
    const x = side < 0 ? -8 : 8 - trackW;
    ctx.fillStyle = COLORS.track;
    roundRect(ctx, x, -7.8, trackW, 15.6, 1.2);
    ctx.fill();
    ctx.strokeStyle = COLORS.trackLight;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    const off = ((o.track % 2) + 2) % 2;
    for (let y = -7.6 + off; y < 7.8; y += 2) {
      ctx.moveTo(x + 0.4, y);
      ctx.lineTo(x + trackW - 0.4, y);
    }
    ctx.stroke();
  }

  // Корпус.
  const hx = -hullW / 2;
  const hy = -hullH / 2;
  const grad = ctx.createLinearGradient(hx, hy, hx + hullW, hy + hullH);
  grad.addColorStop(0, c.light);
  grad.addColorStop(1, c.dark);
  ctx.fillStyle = grad;
  if (v.hull === 'td') {
    // Рубка ПТ-САУ: скошенный лоб.
    ctx.beginPath();
    ctx.moveTo(hx + 1.5, hy);
    ctx.lineTo(hx + hullW - 1.5, hy);
    ctx.lineTo(hx + hullW, hy + 3);
    ctx.lineTo(hx + hullW, hy + hullH);
    ctx.lineTo(hx, hy + hullH);
    ctx.lineTo(hx, hy + 3);
    ctx.closePath();
  } else {
    roundRect(ctx, hx, hy, hullW, hullH, 1.6);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // Корма: решётка двигателя и маркер команды.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(hx + 1.6, hy + hullH - 3.2, hullW - 3.2, 1.8);
  ctx.fillStyle = o.marker;
  ctx.fillRect(hx + 1, hy + hullH - 1.2, hullW - 2, 0.9);

  const recoil = (o.recoil ?? 0) * 1.6;
  const barrelY = -v.barrelLen + recoil;

  const drawBarrels = (fromY: number) => {
    const xs = v.barrels === 2 ? [-1.7, 1.7] : [0];
    for (const bx of xs) {
      ctx.fillStyle = c.dark;
      ctx.fillRect(bx - v.barrelWidth / 2, barrelY, v.barrelWidth, fromY - barrelY);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(bx - v.barrelWidth / 2, barrelY, v.barrelWidth * 0.35, fromY - barrelY);
      if (v.muzzleBrake) {
        ctx.fillStyle = c.dark;
        ctx.fillRect(bx - v.barrelWidth / 2 - 0.5, barrelY - 0.2, v.barrelWidth + 1, 1.6);
      }
    }
  };

  if (v.turret === 'none') {
    // Ствол из рубки + люк.
    drawBarrels(hy + 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, -2.6, hy + 4.5, 5.2, 4.5, 1);
    ctx.fill();
    ctx.fillStyle = c.light;
    ctx.beginPath();
    ctx.arc(1, hy + 9.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawBarrels(0);
    const tg = ctx.createRadialGradient(-1.2, -1.6, 0.5, 0, 0, 6);
    tg.addColorStop(0, c.light);
    tg.addColorStop(1, c.body);
    ctx.fillStyle = tg;
    if (v.turret === 'round') {
      ctx.beginPath();
      ctx.arc(0, 0.6, 4.1, 0, Math.PI * 2);
    } else if (v.turret === 'small') {
      ctx.beginPath();
      ctx.arc(0, 0.8, 3.2, 0, Math.PI * 2);
    } else if (v.turret === 'big') {
      roundRect(ctx, -4.8, -3.6, 9.6, 8.6, 2);
    } else {
      roundRect(ctx, -4, -3, 8, 7.4, 1.4);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
    // Люк командира.
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(1.4, 1.8, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  if (o.flash && o.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.55 * o.flash})`;
    roundRect(ctx, -8, -8, 16, 16, 2);
    ctx.fill();
  }
}
