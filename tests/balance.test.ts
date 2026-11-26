import { describe, expect, it } from 'vitest';
import { balanceTable, penChance } from '../src/meta/balance';

describe('баланс', () => {
  const table = balanceTable();

  it('вероятность пробития считается с учётом разброса', () => {
    expect(penChance(100, 80)).toBe(1);
    expect(penChance(100, 120)).toBe(0);
    expect(penChance(100, 100)).toBeCloseTo(0.5);
  });

  it('враг своего уровня уничтожается за 2-6 выстрелов стоковым орудием', () => {
    for (const r of table) {
      expect(r.stockFront, `tier ${r.tier}`).toBeGreaterThanOrEqual(2);
      expect(r.stockFront, `tier ${r.tier}`).toBeLessThanOrEqual(6);
      expect(r.stockUnpenetrableFront, `tier ${r.tier}`).toBeLessThanOrEqual(2);
    }
  });

  it('топовое орудие заметно лучше стокового', () => {
    for (const r of table) expect(r.topFront).toBeLessThanOrEqual(r.stockFront);
  });

  it('игрок выдерживает 5-14 попаданий врага своего уровня', () => {
    for (const r of table) {
      expect(r.enemyShotsToKillPlayer, `tier ${r.tier}`).toBeGreaterThanOrEqual(5);
      expect(r.enemyShotsToKillPlayer, `tier ${r.tier}`).toBeLessThanOrEqual(14);
    }
  });

  it('переход на следующий уровень занимает 2-14 побед', () => {
    for (const r of table.slice(0, 5)) {
      expect(r.battlesToNext, `tier ${r.tier}`).toBeGreaterThanOrEqual(2);
      expect(r.battlesToNext, `tier ${r.tier}`).toBeLessThanOrEqual(14);
    }
  });
});
