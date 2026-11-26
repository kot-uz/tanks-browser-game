import type { GameEvent } from '../game/entities';
import { DX, DY } from '../game/types';
import { COLORS } from './palette';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  drag: number;
  /** Дым растёт и тает, искры - уменьшаются. */
  smoke: boolean;
}

interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  radius: number;
  color: string;
  fill: boolean;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
}

export interface EffectLabels {
  noPen: string;
  bonus: (kind: string) => string;
  consumable: (kind: string) => string;
}

const MAX_PARTICLES = 600;

/** Визуальные эффекты. Здесь можно Math.random: это не логика боя. */
export class Effects {
  particles: Particle[] = [];
  rings: Ring[] = [];
  texts: FloatText[] = [];
  shake = 0;
  shakeEnabled = true;
  /** Подсветка танков при попадании: id → оставшееся время. */
  flashes = new Map<number, number>();
  /** Отдача: id → оставшееся время. */
  recoils = new Map<number, number>();

  private spawn(p: Omit<Particle, 'max'>): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push({ ...p, max: p.life });
  }

  burst(
    x: number,
    y: number,
    count: number,
    color: string | string[],
    speed: number,
    size: number,
    life: number,
    smoke = false,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * (0.6 + Math.random() * 0.4),
        size: size * (0.6 + Math.random() * 0.6),
        color: Array.isArray(color)
          ? (color[Math.floor(Math.random() * color.length)] as string)
          : color,
        drag: smoke ? 2.5 : 4,
        smoke,
      });
    }
  }

  text(x: number, y: number, text: string, color: string, size = 5): void {
    this.texts.push({ x, y, text, color, life: 0.9, max: 0.9, size });
    if (this.texts.length > 30) this.texts.shift();
  }

  ring(x: number, y: number, radius: number, color: string, life = 0.4, fill = false): void {
    this.rings.push({ x, y, radius, color, life, max: life, fill });
  }

  addShake(amount: number): void {
    if (this.shakeEnabled) this.shake = Math.min(4, this.shake + amount);
  }

  handle(e: GameEvent, labels: EffectLabels): void {
    switch (e.type) {
      case 'shot': {
        const dx = DX[e.dir] as number;
        const dy = DY[e.dir] as number;
        this.burst(e.x + dx * 2, e.y + dy * 2, 4, ['#fff3c4', '#ffc35a'], 30, 1.6, 0.12);
        this.burst(e.x + dx * 2, e.y + dy * 2, 3, 'rgba(200,200,200,0.5)', 10, 2.2, 0.45, true);
        this.ring(e.x + dx * 1.5, e.y + dy * 1.5, 3.2, 'rgba(255,220,140,0.9)', 0.08, true);
        this.recoils.set(e.tankId, 0.15);
        break;
      }
      case 'hit': {
        if (e.penetrated) {
          this.burst(e.x, e.y, 10, ['#ffd27a', '#ff8a3d', '#fff'], 55, 1.3, 0.35);
          this.burst(e.x, e.y, 4, 'rgba(60,60,60,0.6)', 12, 3, 0.7, true);
        } else {
          this.burst(e.x, e.y, 7, ['#dfe9ff', '#9fb7ff', '#fff'], 45, 1, 0.25);
        }
        this.flashes.set(e.targetId, 0.12);
        const visible = e.byPlayer || e.team === 'player';
        if (visible) {
          if (e.damage > 0) {
            const color = e.team === 'player' ? '#ff6b5e' : '#ffe08a';
            this.text(e.x, e.y - 4, `-${e.damage}`, color, e.penetrated ? 5.5 : 4.5);
          }
          if (!e.penetrated)
            this.text(e.x, e.y - (e.damage > 0 ? 10 : 4), labels.noPen, '#cfd8e6', 4.2);
        }
        if (e.team === 'player') this.addShake(e.penetrated ? 1.2 : 0.4);
        break;
      }
      case 'blocked':
        this.ring(e.x, e.y, 4, 'rgba(140,220,255,0.9)', 0.25);
        this.burst(e.x, e.y, 5, '#bfefff', 30, 1, 0.2);
        break;
      case 'tankDestroyed': {
        this.ring(e.x, e.y, 14, 'rgba(255,190,90,0.9)', 0.35, true);
        this.burst(e.x, e.y, 26, ['#ffd27a', '#ff8a3d', '#ff5a3d', '#fff2c0'], 70, 2, 0.55);
        this.burst(e.x, e.y, 12, ['rgba(70,70,70,0.7)', 'rgba(40,40,40,0.7)'], 16, 5, 1.3, true);
        this.burst(e.x, e.y, 8, ['#3a3e45', '#23262b'], 50, 1.6, 0.7);
        this.addShake(e.team === 'player' ? 3 : 1.4);
        break;
      }
      case 'terrain':
        if (e.material === 'brick' && e.destroyed) {
          this.burst(e.x, e.y, 9, [COLORS.brick, COLORS.brickDark, COLORS.mortar], 40, 1.4, 0.45);
          this.burst(e.x, e.y, 3, 'rgba(160,110,80,0.45)', 8, 3, 0.6, true);
        } else {
          this.burst(e.x, e.y, 5, ['#fff', '#cfd8e6', '#ffd27a'], 40, 0.9, 0.2);
        }
        break;
      case 'shellClash':
        this.ring(e.x, e.y, 5, 'rgba(255,240,200,0.95)', 0.18, true);
        this.burst(e.x, e.y, 6, ['#fff', '#ffd27a'], 40, 1, 0.25);
        break;
      case 'baseDestroyed':
        this.ring(e.x, e.y, 22, 'rgba(255,170,80,0.9)', 0.6, true);
        this.burst(e.x, e.y, 40, ['#ffd27a', '#ff8a3d', '#ff5a3d'], 80, 2.4, 0.8);
        this.burst(e.x, e.y, 16, 'rgba(50,50,50,0.7)', 18, 6, 1.8, true);
        this.addShake(4);
        break;
      case 'bonusSpawn':
        this.ring(e.x, e.y, 12, 'rgba(255,255,255,0.7)', 0.5);
        break;
      case 'bonusPickup':
        this.ring(e.x, e.y, 14, 'rgba(255,230,120,0.95)', 0.45);
        this.text(e.x, e.y - 6, labels.bonus(e.kind), '#ffe08a', 5);
        break;
      case 'consumable':
        this.ring(e.x, e.y, 12, 'rgba(140,255,180,0.9)', 0.4);
        this.text(e.x, e.y - 10, labels.consumable(e.kind), '#a8ffc4', 4.5);
        if (e.kind === 'smoke')
          this.burst(e.x, e.y, 18, 'rgba(210,215,220,0.55)', 14, 6, 2.5, true);
        break;
      default:
        break;
    }
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 14 * dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const [id, v] of this.flashes) {
      if (v - dt <= 0) this.flashes.delete(id);
      else this.flashes.set(id, v - dt);
    }
    for (const [id, v] of this.recoils) {
      if (v - dt <= 0) this.recoils.delete(id);
      else this.recoils.set(id, v - dt);
    }
    this.shake = Math.max(0, this.shake - dt * 9);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const r of this.rings) {
      const k = 1 - r.life / r.max;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * (0.4 + k * 0.6), 0, Math.PI * 2);
      if (r.fill) {
        ctx.fillStyle = r.color;
        ctx.fill();
      } else {
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    for (const p of this.particles) {
      const k = p.life / p.max;
      ctx.globalAlpha = p.smoke ? k * 0.9 : Math.min(1, k * 1.5);
      ctx.fillStyle = p.color;
      const size = p.smoke ? p.size * (1.6 - k * 0.6) : p.size * (0.4 + k * 0.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const k = t.life / t.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = `700 ${t.size}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
