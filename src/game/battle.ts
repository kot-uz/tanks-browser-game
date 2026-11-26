import { SHELL_PROFILES, resolveHit } from './combat';
import {
  BASE_POS,
  CELL,
  DT,
  ENEMY_SPAWNS,
  FIELD_SIZE,
  FIELD_TILES,
  GRID,
  PLAYER_SPAWNS,
  SHELL_SIZE,
  TANK_SIZE,
  TILE,
} from './constants';
import type { Bonus, GameEvent, Shell, Tank } from './entities';
import {
  T_BRICK,
  T_BRICK_DMG,
  T_EMPTY,
  T_ICE,
  T_STEEL,
  T_WATER,
  TileMap,
  baseRingCells,
  blocksShell,
  blocksTank,
} from './map';
import { computeFlow } from './pathing';
import { Rng } from './rng';
import { updateAi } from './ai';
import {
  CONSUMABLE_KINDS,
  DX,
  DY,
  SHELL_KINDS,
  type BonusKind,
  type ConsumableKind,
  type Dir,
  type PlayerCommand,
  type ShellKind,
  type TankSpec,
} from './types';

export interface EnemyEntry {
  spec: TankSpec;
  ai: 0 | 1 | 2;
}

/** Источник врагов: конечная очередь (кампания) или бесконечный генератор (выживание). */
export interface EnemySource {
  next(rng: Rng): EnemyEntry | null;
  /** Всего врагов в бою; null - бесконечно. */
  readonly total: number | null;
  /** Текущая волна (для выживания). */
  wave?(): number;
}

export function queueSource(entries: readonly EnemyEntry[]): EnemySource {
  let i = 0;
  return {
    total: entries.length,
    next: () => entries[i++] ?? null,
  };
}

export interface PlayerSetup {
  spec: TankSpec;
  consumables: Partial<Record<ConsumableKind, number>>;
}

export interface BattleConfig {
  seed: number;
  map: Uint8Array;
  players: readonly PlayerSetup[];
  lives: number;
  enemies: EnemySource;
  maxEnemiesOnField: number;
  /** Пауза между появлениями врагов, с. */
  spawnInterval: number;
  /** Каждый N-й враг несёт бонус (0 - без бонусов). */
  bonusEvery: number;
  enemyHpMul: number;
  enemyDamageMul: number;
}

export interface KillRecord {
  specId: string;
  tier: number;
}

export interface PlayerBattleStats {
  kills: KillRecord[];
  damageDealt: number;
  damageReceived: number;
  shots: number;
  hits: number;
  penetrations: number;
  bonuses: number;
  bonusCredits: number;
  livesLost: number;
  shellsUsed: Record<ShellKind, number>;
  consumablesUsed: Record<ConsumableKind, number>;
}

export interface PlayerState {
  index: number;
  spec: TankSpec;
  lives: number;
  tankId: number;
  respawnLeft: number;
  ammo: Record<ShellKind, number>;
  shell: ShellKind;
  consumables: Record<ConsumableKind, number>;
  stats: PlayerBattleStats;
}

export type Outcome = 'victory' | 'defeat';

const SPAWN_TIME = 1;
const PLAYER_RESPAWN = 1.5;
const SPAWN_SHIELD = 3;
const ICE_SLIDE = 0.35;
const BONUS_LIFE = 20;
const FREEZE_TIME = 8;
const FORTIFY_TIME = 15;
const BONUS_SHIELD = 10;
const SMOKE_TIME = 6;
const ADRENALINE_TIME = 8;
const BASE_TARGETS: readonly (readonly [number, number])[] = [
  [BASE_POS[0] / CELL, BASE_POS[1] / CELL - 2],
  [BASE_POS[0] / CELL - 2, BASE_POS[1] / CELL],
  [BASE_POS[0] / CELL + 2, BASE_POS[1] / CELL],
];

function q(v: number): number {
  return Math.round(v * 64) / 64;
}

function overlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function zeroRecord<K extends string>(keys: readonly K[]): Record<K, number> {
  const r = {} as Record<K, number>;
  for (const k of keys) r[k] = 0;
  return r;
}

export class Battle {
  readonly config: BattleConfig;
  readonly rng: Rng;
  readonly map: TileMap;
  tanks: Tank[] = [];
  shells: Shell[] = [];
  bonuses: Bonus[] = [];
  players: PlayerState[];
  tick = 0;
  time = 0;
  enemiesSpawned = 0;
  enemiesKilled = 0;
  freezeLeft = 0;
  fortifyLeft = 0;
  baseAlive = true;
  outcome: Outcome | null = null;
  defeatReason: 'base' | 'lives' | null = null;
  /** Поле расстояний до штаба и до игроков для ИИ. */
  baseFlow: Int32Array;
  playerFlow: Int32Array;
  private baseFlowVersion = -1;
  private nextId = 1;
  private enemySpawnLeft = 1.5;
  private spawnPoint = 1;
  private sourceDone = false;
  private events: GameEvent[] = [];

  constructor(config: BattleConfig) {
    this.config = config;
    this.rng = new Rng(config.seed);
    this.map = new TileMap(config.map);
    this.players = config.players.map((p, index) => {
      const ammo = zeroRecord(SHELL_KINDS);
      for (const kind of SHELL_KINDS) ammo[kind] = p.spec.stats.ammo[kind] ?? 0;
      const consumables = zeroRecord(CONSUMABLE_KINDS);
      for (const kind of CONSUMABLE_KINDS) consumables[kind] = p.consumables[kind] ?? 0;
      return {
        index,
        spec: p.spec,
        lives: config.lives,
        tankId: -1,
        respawnLeft: 0,
        ammo,
        shell: 'ap' as ShellKind,
        consumables,
        stats: {
          kills: [],
          damageDealt: 0,
          damageReceived: 0,
          shots: 0,
          hits: 0,
          penetrations: 0,
          bonuses: 0,
          bonusCredits: 0,
          livesLost: 0,
          shellsUsed: zeroRecord(SHELL_KINDS),
          consumablesUsed: zeroRecord(CONSUMABLE_KINDS),
        },
      };
    });
    this.baseFlow = computeFlow(this.map, BASE_TARGETS);
    this.playerFlow = this.baseFlow;
    this.baseFlowVersion = this.map.version;
    for (const p of this.players) this.spawnPlayer(p);
  }

  /** Забрать накопленные события (для рендера и звука). */
  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  emit(e: GameEvent): void {
    this.events.push(e);
  }

  get enemiesTotal(): number | null {
    return this.config.enemies.total;
  }

  /** Сколько врагов ещё осталось (в очереди и на поле). */
  get enemiesLeft(): number | null {
    const total = this.config.enemies.total;
    return total === null ? null : total - this.enemiesKilled;
  }

  get enemiesInQueue(): number | null {
    const total = this.config.enemies.total;
    return total === null ? null : total - this.enemiesSpawned;
  }

  tankById(id: number): Tank | undefined {
    return this.tanks.find((t) => t.id === id && t.alive);
  }

  playerTank(index: number): Tank | undefined {
    const p = this.players[index];
    return p ? this.tankById(p.tankId) : undefined;
  }

  step(commands: readonly PlayerCommand[]): void {
    if (this.outcome) return;
    this.tick++;
    this.time += DT;
    for (const t of this.tanks) {
      t.px = t.x;
      t.py = t.y;
    }
    for (const s of this.shells) {
      s.px = s.x;
      s.py = s.y;
    }

    this.updateTimers();
    this.updateFlows();
    this.spawnEnemies();
    this.players.forEach((p, i) => this.updatePlayer(p, commands[i] ?? { dir: null, fire: false }));
    for (const t of this.tanks) {
      if (t.alive && t.team === 'enemy' && t.spawnLeft <= 0) updateAi(this, t);
    }
    this.updateShells();
    this.updateBonuses();
    this.tanks = this.tanks.filter((t) => t.alive);
    this.shells = this.shells.filter((s) => s.alive);
    this.checkOutcome();
  }

  private updateTimers(): void {
    if (this.freezeLeft > 0) this.freezeLeft = Math.max(0, this.freezeLeft - DT);
    if (this.fortifyLeft > 0) {
      this.fortifyLeft -= DT;
      if (this.fortifyLeft <= 0) {
        this.fortifyLeft = 0;
        for (const [x, y] of baseRingCells()) {
          if (this.map.get(x, y) === T_STEEL) this.map.set(x, y, T_BRICK);
        }
      }
    }
    for (const t of this.tanks) {
      if (t.spawnLeft > 0) t.spawnLeft = Math.max(0, t.spawnLeft - DT);
      if (t.shieldLeft > 0) t.shieldLeft = Math.max(0, t.shieldLeft - DT);
      if (t.reloadLeft > 0) t.reloadLeft = Math.max(0, t.reloadLeft - DT);
      if (t.smokeLeft > 0) t.smokeLeft = Math.max(0, t.smokeLeft - DT);
      if (t.adrenalineLeft > 0) t.adrenalineLeft = Math.max(0, t.adrenalineLeft - DT);
    }
  }

  private updateFlows(): void {
    if (this.map.version !== this.baseFlowVersion && this.tick % 10 === 0) {
      this.baseFlow = computeFlow(this.map, BASE_TARGETS);
      this.baseFlowVersion = this.map.version;
    }
    if (this.tick % 30 === 0) {
      const targets: [number, number][] = [];
      for (const p of this.players) {
        const t = this.tankById(p.tankId);
        if (t && t.smokeLeft <= 0) targets.push([Math.round(t.x / CELL), Math.round(t.y / CELL)]);
      }
      this.playerFlow = targets.length > 0 ? computeFlow(this.map, targets) : this.baseFlow;
    }
  }

  // ---------- Появление ----------

  private createTank(
    spec: TankSpec,
    team: 'player' | 'enemy',
    x: number,
    y: number,
    dir: Dir,
    playerIndex: number,
  ): Tank {
    const hpMul = team === 'enemy' ? this.config.enemyHpMul : 1;
    const hp = Math.max(1, Math.round(spec.stats.hp * hpMul));
    const ammo =
      team === 'player' ? (this.players[playerIndex] as PlayerState).ammo : zeroRecord(SHELL_KINDS);
    const tank: Tank = {
      id: this.nextId++,
      team,
      playerIndex,
      spec,
      x,
      y,
      px: x,
      py: y,
      dir,
      moving: false,
      hp,
      reloadLeft: 0,
      ammo,
      shell: 'ap',
      shieldLeft: 0,
      spawnLeft: SPAWN_TIME,
      slideLeft: 0,
      adrenalineLeft: 0,
      smokeLeft: 0,
      track: 0,
      carriesBonus: false,
      alive: true,
      ai: null,
    };
    this.tanks.push(tank);
    this.emit({ type: 'spawn', x: x + TANK_SIZE / 2, y: y + TANK_SIZE / 2, team });
    return tank;
  }

  maxHp(t: Tank): number {
    const mul = t.team === 'enemy' ? this.config.enemyHpMul : 1;
    return Math.max(1, Math.round(t.spec.stats.hp * mul));
  }

  private spawnPlayer(p: PlayerState): void {
    const [x, y] = PLAYER_SPAWNS[p.index % PLAYER_SPAWNS.length] as readonly [number, number];
    const t = this.createTank(p.spec, 'player', x, y, 0, p.index);
    t.spawnLeft = 0.6;
    t.shieldLeft = SPAWN_SHIELD;
    t.shell = p.shell;
    p.tankId = t.id;
  }

  private spawnEnemies(): void {
    if (this.sourceDone) return;
    this.enemySpawnLeft -= DT;
    if (this.enemySpawnLeft > 0) return;
    const onField = this.tanks.filter((t) => t.alive && t.team === 'enemy').length;
    if (onField >= this.config.maxEnemiesOnField) return;
    // Ищем свободную точку появления, начиная с текущей.
    for (let k = 0; k < ENEMY_SPAWNS.length; k++) {
      const idx = (this.spawnPoint + k) % ENEMY_SPAWNS.length;
      const [x, y] = ENEMY_SPAWNS[idx] as readonly [number, number];
      const busy = this.tanks.some(
        (t) => t.alive && overlap(t.x, t.y, TANK_SIZE, TANK_SIZE, x, y, TANK_SIZE, TANK_SIZE),
      );
      if (busy) continue;
      const entry = this.config.enemies.next(this.rng);
      if (!entry) {
        this.sourceDone = true;
        return;
      }
      const t = this.createTank(entry.spec, 'enemy', x, y, 2, -1);
      t.ai = {
        level: entry.ai,
        thinkLeft: 0,
        fireLeft: this.rng.range(0.5, 1.5),
        blocked: false,
        wantDir: 2,
      };
      this.enemiesSpawned++;
      const every = this.config.bonusEvery;
      t.carriesBonus = every > 0 && this.enemiesSpawned % every === every - 3;
      this.spawnPoint = (idx + 1) % ENEMY_SPAWNS.length;
      this.enemySpawnLeft = this.config.spawnInterval;
      return;
    }
  }

  // ---------- Игроки ----------

  private updatePlayer(p: PlayerState, cmd: PlayerCommand): void {
    const t = this.tankById(p.tankId);
    if (!t) {
      if (p.lives > 0) {
        p.respawnLeft -= DT;
        if (p.respawnLeft <= 0) this.spawnPlayer(p);
      }
      return;
    }
    if (cmd.shell && (cmd.shell === 'ap' || p.ammo[cmd.shell] > 0) && cmd.shell !== t.shell) {
      t.shell = p.shell = cmd.shell;
      this.emit({ type: 'shellSwitch', kind: t.shell, playerIndex: p.index });
    }
    if (cmd.shellCycle) this.cycleShell(p, t, cmd.shellCycle);
    if (cmd.consumable) this.useConsumable(p, t, cmd.consumable);
    if (t.spawnLeft > 0) return;
    this.driveTank(t, cmd.dir);
    if (cmd.fire) this.fire(t);
  }

  private cycleShell(p: PlayerState, t: Tank, step: 1 | -1): void {
    const n = SHELL_KINDS.length;
    let i = SHELL_KINDS.indexOf(t.shell);
    for (let k = 0; k < n; k++) {
      i = (i + step + n) % n;
      const kind = SHELL_KINDS[i] as ShellKind;
      if (kind === 'ap' || p.ammo[kind] > 0) {
        if (kind !== t.shell) {
          t.shell = p.shell = kind;
          this.emit({ type: 'shellSwitch', kind, playerIndex: p.index });
        }
        return;
      }
    }
  }

  private useConsumable(p: PlayerState, t: Tank, kind: ConsumableKind): void {
    if (p.consumables[kind] <= 0) return;
    const max = this.maxHp(t);
    if (kind === 'repair') {
      if (t.hp >= max) return;
      t.hp = Math.min(max, t.hp + Math.round(max * 0.4));
    } else if (kind === 'smoke') {
      t.smokeLeft = SMOKE_TIME;
    } else {
      t.adrenalineLeft = ADRENALINE_TIME;
      t.reloadLeft *= 0.5;
    }
    p.consumables[kind]--;
    p.stats.consumablesUsed[kind]++;
    this.emit({
      type: 'consumable',
      kind,
      playerIndex: p.index,
      x: t.x + TANK_SIZE / 2,
      y: t.y + TANK_SIZE / 2,
    });
  }

  // ---------- Движение ----------

  /** Ведёт танк в направлении (null - стоп). Возвращает true, если танк упёрся. */
  driveTank(t: Tank, dir: Dir | null): boolean {
    const onIce = this.map.terrainAtPoint(t.x + 8, t.y + 8) === T_ICE;
    if (dir === null) {
      if (onIce && t.slideLeft > 0 && t.moving) {
        t.slideLeft -= DT;
        return this.advance(t, t.spec.stats.speed * DT);
      }
      t.moving = false;
      return false;
    }
    if (dir !== t.dir) {
      if (dir % 2 !== t.dir % 2) {
        // Поворот на 90°: прилипаем к сетке по другой оси, как в классике.
        const sx = dir % 2 === 0 ? Math.round(t.x / CELL) * CELL : t.x;
        const sy = dir % 2 === 1 ? Math.round(t.y / CELL) * CELL : t.y;
        if (!this.blockedAt(t, sx, sy)) {
          t.x = sx;
          t.y = sy;
        }
      }
      t.dir = dir;
    }
    t.moving = true;
    t.slideLeft = onIce ? ICE_SLIDE : 0;
    return this.advance(t, t.spec.stats.speed * DT);
  }

  private blockedAt(t: Tank, x: number, y: number): boolean {
    return this.terrainBlocks(x, y) || this.tankBlocks(t, x, y);
  }

  private terrainBlocks(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x + TANK_SIZE > FIELD_SIZE || y + TANK_SIZE > FIELD_SIZE) return true;
    if (overlap(x, y, TANK_SIZE, TANK_SIZE, BASE_POS[0], BASE_POS[1], TILE, TILE)) return true;
    return this.map.anyInRect(x, y, TANK_SIZE, TANK_SIZE, blocksTank);
  }

  private tankBlocks(t: Tank, x: number, y: number): boolean {
    for (const o of this.tanks) {
      if (o === t || !o.alive) continue;
      if (!overlap(x, y, TANK_SIZE, TANK_SIZE, o.x, o.y, TANK_SIZE, TANK_SIZE)) continue;
      // Если уже перекрываемся (например, после появления), разрешаем разъехаться.
      if (overlap(t.x, t.y, TANK_SIZE, TANK_SIZE, o.x, o.y, TANK_SIZE, TANK_SIZE)) {
        const before = Math.abs(t.x - o.x) + Math.abs(t.y - o.y);
        const after = Math.abs(x - o.x) + Math.abs(y - o.y);
        if (after > before) continue;
      }
      return true;
    }
    return false;
  }

  private advance(t: Tank, dist: number): boolean {
    const dx = DX[t.dir] as number;
    const dy = DY[t.dir] as number;
    let nx = q(t.x + dx * dist);
    let ny = q(t.y + dy * dist);
    if (this.terrainBlocks(nx, ny)) {
      // Подъезжаем вплотную к препятствию по сетке.
      if (dx > 0) nx = Math.floor((nx + TANK_SIZE) / CELL) * CELL - TANK_SIZE;
      if (dx < 0) nx = Math.ceil(nx / CELL) * CELL;
      if (dy > 0) ny = Math.floor((ny + TANK_SIZE) / CELL) * CELL - TANK_SIZE;
      if (dy < 0) ny = Math.ceil(ny / CELL) * CELL;
      if (this.terrainBlocks(nx, ny) || (nx === t.x && ny === t.y)) return true;
      if (this.tankBlocks(t, nx, ny)) return true;
      t.track += Math.abs(nx - t.x) + Math.abs(ny - t.y);
      t.x = nx;
      t.y = ny;
      return true;
    }
    if (this.tankBlocks(t, nx, ny)) return true;
    t.track += dist;
    t.x = nx;
    t.y = ny;
    return false;
  }

  // ---------- Стрельба ----------

  fire(t: Tank): boolean {
    if (t.reloadLeft > 0 || t.spawnLeft > 0) return false;
    const stats = t.spec.stats;
    const maxInFlight = stats.barrels * 2;
    let inFlight = 0;
    for (const s of this.shells) if (s.alive && s.ownerId === t.id) inFlight++;
    if (inFlight >= maxInFlight) return false;

    let kind = t.shell;
    if (kind !== 'ap' && t.ammo[kind] <= 0) kind = t.shell = 'ap';
    const prof = SHELL_PROFILES[kind];
    t.reloadLeft = stats.reload * (t.adrenalineLeft > 0 ? 0.6 : 1);
    const dmgMul = t.team === 'enemy' ? this.config.enemyDamageMul : 1;
    const perBarrel = stats.barrels === 2 ? 0.6 : 1;
    const dx = DX[t.dir] as number;
    const dy = DY[t.dir] as number;
    const cx = t.x + TANK_SIZE / 2 + dx * 8;
    const cy = t.y + TANK_SIZE / 2 + dy * 8;
    const offsets = stats.barrels === 2 ? [-3, 3] : [0];
    for (const off of offsets) {
      const x = cx + (dy !== 0 ? off : 0);
      const y = cy + (dx !== 0 ? off : 0);
      this.shells.push({
        id: this.nextId++,
        ownerId: t.id,
        team: t.team,
        playerIndex: t.playerIndex,
        x,
        y,
        px: x,
        py: y,
        dir: t.dir,
        speed: stats.shellSpeed * prof.speedMul,
        damage: stats.damage * prof.damageMul * perBarrel * dmgMul,
        penetration: stats.penetration * prof.penMul,
        kind,
        alive: true,
      });
    }
    if (kind !== 'ap') {
      t.ammo[kind]--;
      if (t.ammo[kind] <= 0) {
        t.shell = 'ap';
        if (t.team === 'player') {
          const p = this.players[t.playerIndex] as PlayerState;
          p.shell = 'ap';
          this.emit({ type: 'shellSwitch', kind: 'ap', playerIndex: p.index });
        }
      }
    }
    if (t.team === 'player') {
      const st = (this.players[t.playerIndex] as PlayerState).stats;
      st.shots++;
      st.shellsUsed[kind]++;
    }
    this.emit({ type: 'shot', x: cx, y: cy, dir: t.dir, team: t.team, kind, tankId: t.id });
    return true;
  }

  private updateShells(): void {
    for (const s of this.shells) {
      if (!s.alive) continue;
      const dist = s.speed * DT;
      const steps = Math.max(1, Math.ceil(dist / 2));
      const stepLen = dist / steps;
      for (let i = 0; i < steps && s.alive; i++) {
        s.x = q(s.x + (DX[s.dir] as number) * stepLen);
        s.y = q(s.y + (DY[s.dir] as number) * stepLen);
        this.collideShell(s);
      }
    }
  }

  private collideShell(s: Shell): void {
    const h = SHELL_SIZE / 2;
    const x = s.x - h;
    const y = s.y - h;
    if (s.x < 0 || s.y < 0 || s.x > FIELD_SIZE || s.y > FIELD_SIZE) {
      s.alive = false;
      this.emit({
        type: 'terrain',
        x: Math.min(Math.max(s.x, 0), FIELD_SIZE),
        y: Math.min(Math.max(s.y, 0), FIELD_SIZE),
        material: 'steel',
        destroyed: false,
      });
      return;
    }
    // Снаряд против снаряда.
    for (const o of this.shells) {
      if (o === s || !o.alive || o.team === s.team) continue;
      if (
        overlap(
          x,
          y,
          SHELL_SIZE,
          SHELL_SIZE,
          o.x - h - 1,
          o.y - h - 1,
          SHELL_SIZE + 2,
          SHELL_SIZE + 2,
        )
      ) {
        s.alive = o.alive = false;
        this.emit({ type: 'shellClash', x: (s.x + o.x) / 2, y: (s.y + o.y) / 2 });
        return;
      }
    }
    // Танки.
    for (const t of this.tanks) {
      if (!t.alive || t.team === s.team || t.spawnLeft > 0) continue;
      if (overlap(x, y, SHELL_SIZE, SHELL_SIZE, t.x, t.y, TANK_SIZE, TANK_SIZE)) {
        s.alive = false;
        this.hitTank(s, t);
        return;
      }
    }
    // Штаб.
    if (
      this.baseAlive &&
      overlap(x, y, SHELL_SIZE, SHELL_SIZE, BASE_POS[0], BASE_POS[1], TILE, TILE)
    ) {
      s.alive = false;
      this.baseAlive = false;
      this.emit({ type: 'baseDestroyed', x: BASE_POS[0] + 8, y: BASE_POS[1] + 8 });
      this.setOutcome('defeat', 'base');
      return;
    }
    // Местность.
    if (this.map.anyInRect(x, y, SHELL_SIZE, SHELL_SIZE, blocksShell)) {
      s.alive = false;
      this.impactTerrain(s);
    }
  }

  private impactTerrain(s: Shell): void {
    const prof = SHELL_PROFILES[s.kind];
    const vertical = s.dir % 2 === 0;
    const dx = DX[s.dir] as number;
    const dy = DY[s.dir] as number;
    // Передний край снаряда.
    const fx = s.x + dx * (SHELL_SIZE / 2 - 0.01);
    const fy = s.y + dy * (SHELL_SIZE / 2 - 0.01);
    const across0 = Math.floor(((vertical ? s.x : s.y) - 7.9) / CELL);
    const across1 = Math.floor(((vertical ? s.x : s.y) + 7.9) / CELL);
    let along = Math.floor((vertical ? fy : fx) / CELL);
    let destroyed = false;
    let steelHit = false;
    const brickDamage = Math.max(prof.brickDamage, s.penetration >= 150 ? 2 : 1);
    for (let d = 0; d < prof.brickDepth; d++) {
      for (let a = across0; a <= across1; a++) {
        const cx = vertical ? a : along;
        const cy = vertical ? along : a;
        if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) continue;
        const t = this.map.get(cx, cy);
        if (t === T_BRICK) {
          this.map.set(cx, cy, brickDamage >= 2 ? T_EMPTY : T_BRICK_DMG);
          destroyed = true;
        } else if (t === T_BRICK_DMG) {
          this.map.set(cx, cy, T_EMPTY);
          destroyed = true;
        } else if (t === T_STEEL) {
          steelHit = true;
          if (prof.breaksSteel) {
            this.map.set(cx, cy, T_EMPTY);
            destroyed = true;
          }
        }
      }
      along += vertical ? dy : dx;
    }
    this.emit({
      type: 'terrain',
      x: fx,
      y: fy,
      material: steelHit ? 'steel' : 'brick',
      destroyed,
    });
  }

  private hitTank(s: Shell, t: Tank): void {
    if (t.shieldLeft > 0) {
      this.emit({ type: 'blocked', x: s.x, y: s.y });
      return;
    }
    const res = resolveHit(s, { dir: t.dir, armor: t.spec.stats.armor }, this.rng);
    const dealt = Math.min(t.hp, res.damage);
    t.hp -= res.damage;
    this.emit({
      type: 'hit',
      targetId: t.id,
      x: s.x,
      y: s.y,
      team: t.team,
      penetrated: res.penetrated,
      damage: res.damage,
      side: res.side,
      byPlayer: s.team === 'player',
    });
    const shooter = s.team === 'player' ? this.players[s.playerIndex] : undefined;
    if (shooter) {
      shooter.stats.hits++;
      if (res.penetrated) shooter.stats.penetrations++;
      shooter.stats.damageDealt += dealt;
    }
    if (t.team === 'player') {
      (this.players[t.playerIndex] as PlayerState).stats.damageReceived += dealt;
    }
    if (t.hp <= 0) this.destroyTank(t, shooter ? shooter.index : -1);
  }

  destroyTank(t: Tank, byPlayer: number): void {
    if (!t.alive) return;
    t.alive = false;
    t.hp = 0;
    this.emit({
      type: 'tankDestroyed',
      x: t.x + TANK_SIZE / 2,
      y: t.y + TANK_SIZE / 2,
      team: t.team,
      specId: t.spec.id,
      tier: t.spec.tier,
    });
    if (t.team === 'enemy') {
      this.enemiesKilled++;
      const killer = byPlayer >= 0 ? this.players[byPlayer] : undefined;
      if (killer) killer.stats.kills.push({ specId: t.spec.id, tier: t.spec.tier });
      if (t.carriesBonus) this.spawnBonus();
    } else {
      const p = this.players[t.playerIndex] as PlayerState;
      p.lives--;
      p.stats.livesLost++;
      p.tankId = -1;
      p.respawnLeft = PLAYER_RESPAWN;
      if (this.players.every((pl) => pl.lives <= 0)) this.setOutcome('defeat', 'lives');
    }
  }

  // ---------- Бонусы ----------

  spawnBonus(kind?: BonusKind): void {
    const kinds: BonusKind[] = ['shield', 'freeze', 'bomb', 'fortify', 'repair', 'life', 'credits'];
    const weights = [3, 2, 2, 2, 3, 1, 3];
    const k = kind ?? this.rng.weighted(kinds, weights);
    const candidates: [number, number][] = [];
    for (let ty = 1; ty < FIELD_TILES - 1; ty++) {
      for (let tx = 0; tx < FIELD_TILES; tx++) {
        const x = tx * TILE;
        const y = ty * TILE;
        const bad = this.map.anyInRect(x, y, TILE, TILE, (c) => c === T_STEEL || c === T_WATER);
        if (!bad) candidates.push([x, y]);
      }
    }
    if (candidates.length === 0) return;
    const [x, y] = this.rng.pick(candidates);
    this.bonuses = [{ id: this.nextId++, kind: k, x, y, lifeLeft: BONUS_LIFE }];
    this.emit({ type: 'bonusSpawn', kind: k, x: x + 8, y: y + 8 });
  }

  private updateBonuses(): void {
    for (const b of this.bonuses) {
      b.lifeLeft -= DT;
      if (b.lifeLeft <= 0) continue;
      for (const t of this.tanks) {
        if (!t.alive || t.team !== 'player' || t.spawnLeft > 0) continue;
        if (!overlap(t.x, t.y, TANK_SIZE, TANK_SIZE, b.x + 2, b.y + 2, TILE - 4, TILE - 4))
          continue;
        this.applyBonus(b.kind, t);
        b.lifeLeft = 0;
        this.emit({
          type: 'bonusPickup',
          kind: b.kind,
          x: b.x + 8,
          y: b.y + 8,
          playerIndex: t.playerIndex,
        });
        break;
      }
    }
    this.bonuses = this.bonuses.filter((b) => b.lifeLeft > 0);
  }

  private applyBonus(kind: BonusKind, t: Tank): void {
    const p = this.players[t.playerIndex] as PlayerState;
    p.stats.bonuses++;
    switch (kind) {
      case 'shield':
        t.shieldLeft = BONUS_SHIELD;
        break;
      case 'freeze':
        this.freezeLeft = FREEZE_TIME;
        break;
      case 'bomb':
        for (const e of this.tanks) {
          if (e.alive && e.team === 'enemy' && e.spawnLeft <= 0) this.destroyTank(e, p.index);
        }
        break;
      case 'fortify':
        this.fortifyLeft = FORTIFY_TIME;
        for (const [x, y] of baseRingCells()) {
          const occupied = this.tanks.some(
            (o) =>
              o.alive && overlap(o.x, o.y, TANK_SIZE, TANK_SIZE, x * CELL, y * CELL, CELL, CELL),
          );
          if (!occupied) this.map.set(x, y, T_STEEL);
        }
        break;
      case 'repair':
        t.hp = Math.min(this.maxHp(t), t.hp + Math.round(this.maxHp(t) * 0.5));
        break;
      case 'life':
        p.lives++;
        break;
      case 'credits':
        p.stats.bonusCredits++;
        break;
    }
  }

  // ---------- Итог ----------

  private setOutcome(outcome: Outcome, reason?: 'base' | 'lives'): void {
    if (this.outcome) return;
    this.outcome = outcome;
    if (outcome === 'defeat') {
      this.defeatReason = reason ?? 'lives';
      this.emit({ type: 'defeat', reason: this.defeatReason });
    } else {
      this.emit({ type: 'victory' });
    }
  }

  private checkOutcome(): void {
    if (this.outcome) return;
    const total = this.config.enemies.total;
    if (total === null) return;
    if (this.enemiesKilled >= total) this.setOutcome('victory');
  }
}
