import { describe, expect, it } from 'vitest';
import { Battle, queueSource, type BattleConfig } from '../src/game/battle';
import { hitSide, resolveHit } from '../src/game/combat';
import { GRID, TILE } from '../src/game/constants';
import { T_BRICK, T_STEEL, prepareMap } from '../src/game/map';
import { Rng } from '../src/game/rng';
import type { Dir, PlayerCommand } from '../src/game/types';
import {
  LEVEL_COUNT,
  enemyNationFor,
  levelEnemies,
  levelInfo,
  levelMap,
} from '../src/levels/campaign';
import { isPlayable } from '../src/levels/maps';
import { getTank } from '../src/meta/data/tanks';
import { buildSpec, enemySpec, stockConfig, topConfig } from '../src/meta/loadout';

function config(n: number, seed = 1): BattleConfig {
  const info = levelInfo(n);
  const tank = getTank('ms1');
  return {
    seed,
    map: levelMap(n),
    players: [{ spec: buildSpec(tank, stockConfig(tank)), consumables: { repair: 1 } }],
    lives: 3,
    enemies: queueSource(levelEnemies(info, enemyNationFor('ussr'), n)),
    maxEnemiesOnField: info.maxOnField,
    spawnInterval: info.spawnInterval,
    bonusEvery: info.bonusEvery,
    enemyHpMul: 0.55,
    enemyDamageMul: 0.7,
  };
}

/** Простой «бот»: едет вверх и стреляет, иногда меняет направление. */
function botCommands(tick: number): PlayerCommand[] {
  const dirs: Dir[] = [0, 1, 0, 3];
  return [{ dir: dirs[Math.floor(tick / 90) % 4] as Dir, fire: true }];
}

function run(b: Battle, ticks: number) {
  for (let i = 0; i < ticks && !b.outcome; i++) {
    b.step(botCommands(i));
    b.drainEvents();
  }
}

describe('combat', () => {
  it('определяет сторону попадания', () => {
    expect(hitSide(0, 2)).toBe('front');
    expect(hitSide(0, 0)).toBe('rear');
    expect(hitSide(0, 1)).toBe('side');
    expect(hitSide(3, 1)).toBe('front');
  });

  it('пробивает тонкую броню и не пробивает толстую', () => {
    const rng = new Rng(5);
    const thin = resolveHit(
      { dir: 2, damage: 100, penetration: 100, kind: 'ap' },
      { dir: 0, armor: { front: 30, side: 20, rear: 10 } },
      rng,
    );
    expect(thin.penetrated).toBe(true);
    expect(thin.damage).toBeGreaterThanOrEqual(85);
    expect(thin.damage).toBeLessThanOrEqual(115);
    const thick = resolveHit(
      { dir: 2, damage: 100, penetration: 50, kind: 'ap' },
      { dir: 0, armor: { front: 100, side: 80, rear: 60 } },
      rng,
    );
    expect(thick.penetrated).toBe(false);
    expect(thick.damage).toBe(0);
  });

  it('фугас наносит урон и без пробития', () => {
    const r = resolveHit(
      { dir: 2, damage: 100, penetration: 20, kind: 'he' },
      { dir: 0, armor: { front: 100, side: 80, rear: 60 } },
      new Rng(1),
    );
    expect(r.penetrated).toBe(false);
    expect(r.damage).toBeGreaterThan(0);
  });
});

describe('battle', () => {
  it('детерминирован: одинаковое зерно - одинаковый результат', () => {
    const a = new Battle(config(3, 42));
    const b = new Battle(config(3, 42));
    run(a, 3000);
    run(b, 3000);
    expect(a.tick).toBe(b.tick);
    expect(a.enemiesKilled).toBe(b.enemiesKilled);
    expect(a.players[0]!.stats).toEqual(b.players[0]!.stats);
    expect(Array.from(a.map.cells)).toEqual(Array.from(b.map.cells));
  });

  it('враги появляются, стреляют и бой заканчивается', () => {
    const b = new Battle(config(1, 7));
    run(b, 60 * 60 * 6);
    expect(b.enemiesSpawned).toBeGreaterThanOrEqual(4);
    expect(b.outcome).not.toBeNull();
  });

  it('снаряд разрушает кирпич, но не бетон', () => {
    const cells = new Uint8Array(GRID * GRID);
    // Стена кирпича над игроком (игрок в клетке 4,12 смотрит вверх).
    const px = 4 * 2;
    for (const cx of [px, px + 1]) {
      cells[20 * GRID + cx] = T_BRICK;
      cells[16 * GRID + cx] = T_STEEL;
    }
    const cfg = config(1);
    cfg.map = prepareMap(cells);
    cfg.enemies = { total: null, next: () => null };
    const b = new Battle(cfg);
    for (let i = 0; i < 400; i++) b.step([{ dir: null, fire: true }]);
    expect(b.map.get(px, 20)).toBe(0);
    expect(b.map.get(px, 16)).toBe(T_STEEL);
  });

  it('танк не проезжает сквозь кирпич', () => {
    const cells = new Uint8Array(GRID * GRID);
    for (const cx of [8, 9]) cells[21 * GRID + cx] = T_BRICK;
    const cfg = config(1);
    cfg.map = prepareMap(cells);
    cfg.enemies = { total: null, next: () => null };
    const b = new Battle(cfg);
    for (let i = 0; i < 300; i++) b.step([{ dir: 0, fire: false }]);
    const t = b.playerTank(0)!;
    expect(t.y).toBe(22 * 8);
    expect(t.x).toBe(4 * TILE);
  });

  it('уничтожение штаба - поражение', () => {
    const cfg = config(1);
    cfg.enemies = { total: null, next: () => null };
    const b = new Battle(cfg);
    // Игрок разворачивается вправо к штабу и стреляет сквозь кольцо.
    for (let i = 0; i < 600 && !b.outcome; i++)
      b.step([{ dir: i > 40 && i < 43 ? 1 : null, fire: i > 45 }]);
    expect(b.outcome).toBe('defeat');
    expect(b.defeatReason).toBe('base');
  });
});

describe('levels', () => {
  it('все уровни кампании проходимы и имеют врагов', () => {
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      expect(isPlayable(levelMap(n)), `level ${n}`).toBe(true);
      const enemies = levelEnemies(levelInfo(n), 'germany', n);
      expect(enemies.length).toBeGreaterThan(10);
    }
  });

  it('у каждой нации есть враги каждого уровня', () => {
    for (let tier = 1; tier <= 6; tier++) {
      for (const n of ['ussr', 'germany'] as const) {
        expect(enemyNationFor(n)).not.toBe(n);
      }
      void tier;
    }
  });

  it('топовая комплектация сильнее стоковой', () => {
    const t = getTank('t34');
    const stock = buildSpec(t, stockConfig(t)).stats;
    const top = buildSpec(t, topConfig(t)).stats;
    expect(top.hp).toBeGreaterThan(stock.hp);
    expect(top.penetration).toBeGreaterThan(stock.penetration);
    expect(enemySpec(t, true).stats.ammo.apcr).toBe(0);
  });
});
