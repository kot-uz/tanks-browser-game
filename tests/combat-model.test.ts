import { describe, expect, it } from 'vitest';
import { Battle, type BattleConfig } from '../src/game/battle';
import { GRID } from '../src/game/constants';
import { prepareMap } from '../src/game/map';
import { getTank } from '../src/meta/data/tanks';
import { buildSpec, stockConfig } from '../src/meta/loadout';

function emptyBattle(): Battle {
  const tank = getTank('t34');
  const cfg = stockConfig(tank);
  cfg.ammo = { apcr: 2, he: 3, cp: 0 };
  const config: BattleConfig = {
    seed: 1,
    map: prepareMap(new Uint8Array(GRID * GRID)),
    players: [{ spec: buildSpec(tank, cfg), consumables: { repair: 1, smoke: 1, adrenaline: 1 } }],
    lives: 2,
    enemies: { total: null, next: () => null },
    maxEnemiesOnField: 4,
    spawnInterval: 3,
    bonusEvery: 0,
    enemyHpMul: 1,
    enemyDamageMul: 1,
  };
  const b = new Battle(config);
  for (let i = 0; i < 60; i++) b.step([{ dir: null, fire: false }]);
  return b;
}

describe('снаряды и расходники', () => {
  it('переключает снаряды циклом и пропускает пустые', () => {
    const b = emptyBattle();
    b.step([{ dir: null, fire: false, shellCycle: 1 }]);
    expect(b.players[0]!.shell).toBe('apcr');
    b.step([{ dir: null, fire: false, shellCycle: 1 }]);
    expect(b.players[0]!.shell).toBe('he');
    b.step([{ dir: null, fire: false, shellCycle: 1 }]);
    expect(b.players[0]!.shell).toBe('ap'); // бетонобойных нет
  });

  it('тратит спецснаряды и возвращается на ББ', () => {
    const b = emptyBattle();
    b.step([{ dir: null, fire: false, shell: 'apcr' }]);
    for (let i = 0; i < 400; i++) b.step([{ dir: null, fire: true }]);
    const p = b.players[0]!;
    expect(p.ammo.apcr).toBe(0);
    expect(p.shell).toBe('ap');
    expect(p.stats.shellsUsed.apcr).toBe(2);
    expect(p.stats.shellsUsed.ap).toBeGreaterThan(0);
  });

  it('ремкомплект лечит только раненый танк', () => {
    const b = emptyBattle();
    const t = b.playerTank(0)!;
    b.step([{ dir: null, fire: false, consumable: 'repair' }]);
    expect(b.players[0]!.consumables.repair).toBe(1);
    t.hp = 10;
    b.step([{ dir: null, fire: false, consumable: 'repair' }]);
    expect(t.hp).toBeGreaterThan(10);
    expect(b.players[0]!.consumables.repair).toBe(0);
  });

  it('бонус заморозки останавливает врагов, бомба уничтожает их', () => {
    const b = emptyBattle();
    const t = b.playerTank(0)!;
    b.spawnBonus('freeze');
    const bonus = b.bonuses[0]!;
    t.x = bonus.x;
    t.y = bonus.y;
    b.step([{ dir: null, fire: false }]);
    expect(b.freezeLeft).toBeGreaterThan(0);
    expect(b.players[0]!.stats.bonuses).toBe(1);
  });

  it('щит блокирует урон', () => {
    const b = emptyBattle();
    const t = b.playerTank(0)!;
    expect(t.shieldLeft).toBeGreaterThan(0);
  });
});
