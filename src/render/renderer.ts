import type { Battle } from '../game/battle';
import { BASE_POS, FIELD_SIZE, TANK_SIZE, TILE } from '../game/constants';
import type { Bonus, GameEvent, Tank } from '../game/entities';
import type { BonusKind } from '../game/types';
import { Effects, type EffectLabels } from './effects';
import { COLORS } from './palette';
import { drawForest, drawStaticTerrain, drawWater } from './terrain';
import { drawTank } from './tank-sprite';

const PLAYER_MARKERS = [COLORS.player1, COLORS.player2];

export class BattleRenderer {
  readonly effects = new Effects();
  private readonly ctx: CanvasRenderingContext2D;
  private staticLayer: HTMLCanvasElement | OffscreenCanvas | null = null;
  private staticVersion = -1;
  private staticScale = 0;
  private time = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private labels: EffectLabels,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported');
    this.ctx = ctx;
  }

  setLabels(labels: EffectLabels): void {
    this.labels = labels;
  }

  /** Размер буфера в физических пикселях. */
  resize(pixelWidth: number, pixelHeight: number): void {
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
      this.staticVersion = -1;
    }
  }

  private ensureStatic(battle: Battle, scale: number): HTMLCanvasElement | OffscreenCanvas {
    const w = Math.max(1, this.canvas.width);
    const h = Math.max(1, this.canvas.height);
    if (!this.staticLayer || this.staticLayer.width !== w || this.staticLayer.height !== h) {
      this.staticLayer =
        typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(w, h)
          : document.createElement('canvas');
      this.staticLayer.width = w;
      this.staticLayer.height = h;
      this.staticVersion = -1;
    }
    if (this.staticVersion !== battle.map.version || this.staticScale !== scale) {
      const sctx = this.staticLayer.getContext('2d') as CanvasRenderingContext2D;
      sctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawStaticTerrain(sctx, battle.map);
      this.staticVersion = battle.map.version;
      this.staticScale = scale;
    }
    return this.staticLayer;
  }

  render(battle: Battle, alpha: number, frameDt: number, events: readonly GameEvent[]): void {
    const ctx = this.ctx;
    this.time += frameDt;
    for (const e of events) this.effects.handle(e, this.labels);
    this.effects.update(frameDt);

    const scale = this.canvas.width / FIELD_SIZE;
    if (!(scale > 0)) return;
    const layer = this.ensureStatic(battle, scale);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const shake = this.effects.shake;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * scale : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * scale : 0;
    ctx.drawImage(layer as CanvasImageSource, sx, sy);
    ctx.setTransform(scale, 0, 0, scale, sx, sy);

    drawWater(ctx, battle.map, this.time);
    this.drawBase(battle);
    for (const b of battle.bonuses) this.drawBonus(b);
    for (const t of battle.tanks) this.drawTankEntity(t, alpha);
    this.drawShells(battle, alpha);
    drawForest(ctx, battle.map);
    for (const t of battle.tanks) this.drawOverlay(battle, t, alpha);
    this.effects.draw(ctx);

    if (battle.freezeLeft > 0) {
      ctx.fillStyle = `rgba(140,200,255,${Math.min(0.12, battle.freezeLeft * 0.05)})`;
      ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);
    }
  }

  private lerp(a: number, b: number, k: number): number {
    return a + (b - a) * k;
  }

  private drawTankEntity(t: Tank, alpha: number): void {
    const ctx = this.ctx;
    const x = this.lerp(t.px, t.x, alpha) + TANK_SIZE / 2;
    const y = this.lerp(t.py, t.y, alpha) + TANK_SIZE / 2;
    if (t.spawnLeft > 0) {
      this.drawSpawnStar(x, y, t.spawnLeft);
      return;
    }
    // Бонусный враг мигает.
    const bonusBlink = t.carriesBonus && Math.floor(this.time * 6) % 2 === 0;
    const marker =
      t.team === 'enemy' ? COLORS.enemy : (PLAYER_MARKERS[t.playerIndex] ?? COLORS.player1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((t.dir * Math.PI) / 2);
    drawTank(ctx, {
      visual: t.spec.visual,
      track: t.track,
      marker,
      flash: Math.max(bonusBlink ? 0.6 : 0, (this.effects.flashes.get(t.id) ?? 0) / 0.12),
      recoil: (this.effects.recoils.get(t.id) ?? 0) / 0.15,
    });
    ctx.restore();
  }

  /** То, что рисуется поверх леса: щит, полоса HP, дым. */
  private drawOverlay(battle: Battle, t: Tank, alpha: number): void {
    if (t.spawnLeft > 0) return;
    const ctx = this.ctx;
    const x = this.lerp(t.px, t.x, alpha) + TANK_SIZE / 2;
    const y = this.lerp(t.py, t.y, alpha) + TANK_SIZE / 2;
    if (t.shieldLeft > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
      ctx.strokeStyle = `rgba(140,220,255,${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(140,220,255,0.08)';
      ctx.fill();
    }
    if (t.smokeLeft > 0) {
      ctx.fillStyle = `rgba(210,215,220,${Math.min(0.35, t.smokeLeft * 0.1)})`;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    const max = battle.maxHp(t);
    if (t.hp < max || t.team === 'player') {
      const w = 14;
      const frac = Math.max(0, t.hp / max);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - w / 2 - 0.4, y - 11.4, w + 0.8, 2.2);
      ctx.fillStyle = t.team === 'enemy' ? '#ff5f52' : frac > 0.35 ? '#7ddc5c' : '#ffb347';
      ctx.fillRect(x - w / 2, y - 11, w * frac, 1.4);
    }
  }

  private drawSpawnStar(x: number, y: number, left: number): void {
    const ctx = this.ctx;
    const k = this.time * 8;
    const r = 4 + Math.abs(Math.sin(k)) * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k * 0.5);
    ctx.globalAlpha = Math.min(1, left * 3);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? r : r * 0.35;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawShells(battle: Battle, alpha: number): void {
    const ctx = this.ctx;
    for (const s of battle.shells) {
      const x = this.lerp(s.px, s.x, alpha);
      const y = this.lerp(s.py, s.y, alpha);
      const color = s.team === 'player' ? COLORS.shellPlayer : COLORS.shellEnemy;
      const dx = Math.sign(s.x - s.px);
      const dy = Math.sign(s.y - s.py);
      // Трассер.
      const grad = ctx.createLinearGradient(x, y, x - dx * 9, y - dy * 9);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.kind === 'he' ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dx * 9, y - dy * 9);
      ctx.stroke();
      ctx.fillStyle = s.kind === 'apcr' ? '#c8f0ff' : s.kind === 'he' ? '#ffb070' : '#fff6d8';
      ctx.beginPath();
      ctx.arc(x, y, s.kind === 'he' ? 1.6 : 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBase(battle: Battle): void {
    const ctx = this.ctx;
    const [bx, by] = BASE_POS;
    const cx = bx + TILE / 2;
    const cy = by + TILE / 2;
    if (!battle.baseAlive) {
      ctx.fillStyle = '#2c2a27';
      ctx.beginPath();
      ctx.roundRect(bx + 1, by + 2, 14, 13, 2);
      ctx.fill();
      ctx.fillStyle = '#4a4540';
      for (const [ox, oy, r] of [
        [4, 6, 2.2],
        [10, 5, 1.8],
        [7, 11, 2.6],
        [12, 11, 1.5],
      ] as const) {
        ctx.beginPath();
        ctx.arc(bx + ox, by + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    // Бункер.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(bx + 1.6, by + 2.6, 14, 13, 3);
    ctx.fill();
    const g = ctx.createLinearGradient(bx, by, bx + TILE, by + TILE);
    g.addColorStop(0, '#9aa1a8');
    g.addColorStop(1, '#5d646b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(bx + 1, by + 2, 14, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#2b2f35';
    ctx.fillRect(bx + 4, by + 9.5, 8, 2);
    // Флаг.
    ctx.strokeStyle = '#e8ecf2';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy + 1);
    ctx.lineTo(cx - 2, by - 3);
    ctx.stroke();
    const wave = Math.sin(this.time * 5) * 0.6;
    ctx.fillStyle = COLORS.player1;
    ctx.beginPath();
    ctx.moveTo(cx - 2, by - 3);
    ctx.quadraticCurveTo(cx + 1.5, by - 3.6 + wave, cx + 4.5, by - 2.6);
    ctx.lineTo(cx + 4.5, by + 0.6);
    ctx.quadraticCurveTo(cx + 1.5, by + wave, cx - 2, by + 0.6);
    ctx.closePath();
    ctx.fill();
  }

  private drawBonus(b: Bonus): void {
    if (b.lifeLeft < 5 && Math.floor(this.time * 6) % 2 === 0) return;
    const ctx = this.ctx;
    const cx = b.x + TILE / 2;
    const cy = b.y + TILE / 2 + Math.sin(this.time * 4) * 0.6;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.roundRect(cx - 6.4, cy - 5.4, 13, 13, 3);
    ctx.fill();
    ctx.fillStyle = '#f7f2e6';
    ctx.beginPath();
    ctx.roundRect(cx - 7, cy - 6, 14, 12.5, 3);
    ctx.fill();
    ctx.strokeStyle = '#c99a2e';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    drawBonusIcon(ctx, b.kind, cx, cy);
  }
}

export function drawBonusIcon(
  ctx: CanvasRenderingContext2D,
  kind: BonusKind,
  cx: number,
  cy: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#2b3442';
  ctx.strokeStyle = '#2b3442';
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(3.6, -2.6);
      ctx.quadraticCurveTo(3.4, 2.6, 0, 4.2);
      ctx.quadraticCurveTo(-3.4, 2.6, -3.6, -2.6);
      ctx.closePath();
      ctx.fillStyle = '#3d8bd9';
      ctx.fill();
      break;
    case 'freeze':
      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(0, 4);
        ctx.strokeStyle = '#3aa6d9';
        ctx.stroke();
      }
      break;
    case 'bomb':
      ctx.fillStyle = '#2b3442';
      ctx.beginPath();
      ctx.arc(0, 0.8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5483d';
      ctx.beginPath();
      ctx.moveTo(1.8, -1.8);
      ctx.quadraticCurveTo(3, -4, 4.4, -3.6);
      ctx.stroke();
      break;
    case 'fortify':
      ctx.fillStyle = '#7d8590';
      ctx.fillRect(-4, -1, 8, 4.5);
      ctx.fillRect(-4, -3.6, 2, 2.6);
      ctx.fillRect(-1, -3.6, 2, 2.6);
      ctx.fillRect(2, -3.6, 2, 2.6);
      break;
    case 'repair':
      ctx.fillStyle = '#d93b3b';
      ctx.fillRect(-1.2, -4, 2.4, 8);
      ctx.fillRect(-4, -1.2, 8, 2.4);
      break;
    case 'life':
      ctx.fillStyle = '#e5483d';
      ctx.beginPath();
      ctx.moveTo(0, 3.8);
      ctx.bezierCurveTo(-5, 0, -3, -4.5, 0, -1.8);
      ctx.bezierCurveTo(3, -4.5, 5, 0, 0, 3.8);
      ctx.fill();
      break;
    case 'credits':
      ctx.fillStyle = '#e0a422';
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.font = '700 5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.3);
      break;
  }
  ctx.restore();
}
