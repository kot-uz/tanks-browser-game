import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { TANKS, TIER_XP, getTank } from '../src/meta/data/tanks';
import { applyRewards, type BattleRewards } from '../src/meta/economy';
import { migrateProfile, newProfile } from '../src/meta/profile';
import { LocalAdapter, exportProfile, importProfile } from '../src/meta/storage';
import {
  buyTank,
  crewPoints,
  mountEquipment,
  mountModule,
  researchModule,
  researchTank,
  tankState,
  trainCrew,
} from '../src/meta/techtree';

const reward = (xp: number, credits: number): BattleRewards => ({
  victory: true,
  stars: 3,
  kills: 10,
  credits,
  xp,
  freeXp: Math.round(xp * 0.05),
  repair: 0,
  ammo: 0,
  consumables: 0,
  net: credits,
});

describe('данные танков', () => {
  it('у всех родителей корректные ссылки и уровень ниже', () => {
    for (const t of TANKS) {
      for (const par of t.parents) {
        const parent = getTank(par.tank);
        expect(parent.tier, `${t.id} <- ${par.tank}`).toBeLessThan(t.tier);
        expect(parent.nation).toBe(t.nation);
      }
      expect(t.guns.length).toBeGreaterThan(0);
    }
  });

  it('все машины достижимы от стартовых', () => {
    for (const t of TANKS) {
      let cur = t;
      let guard = 0;
      while (cur.parents.length > 0 && guard++ < 10) cur = getTank(cur.parents[0]!.tank);
      expect(cur.tier).toBe(1);
    }
  });

  it('в данных нет длинного тире', () => {
    expect(JSON.stringify(TANKS)).not.toContain('—');
  });
});

describe('дерево исследований', () => {
  it('полный цикл: опыт → модуль → машина → покупка', () => {
    const p = newProfile();
    expect(tankState(p, getTank('t26'))).toBe('locked');
    applyRewards(p, 'ms1', reward(2000, 20000));
    const topGun = getTank('ms1').guns[1]!;
    expect(researchModule(p, 'ms1', topGun.id)).toEqual({ ok: true });
    expect(mountModule(p, 'ms1', topGun.id)).toEqual({ ok: true });
    expect(p.tanks.ms1!.config.gun).toBe(1);
    expect(tankState(p, getTank('t26'))).toBe('available');
    expect(researchTank(p, 't26')).toEqual({ ok: true });
    expect(buyTank(p, 't26')).toEqual({ ok: true });
    expect(p.tanks.t26).toBeDefined();
    expect(p.credits).toBeLessThan(2500 + 20000);
  });

  it('не даёт исследовать без опыта и купить без кредитов', () => {
    const p = newProfile();
    const topGun = getTank('ms1').guns[1]!;
    expect(researchModule(p, 'ms1', topGun.id)).toEqual({ ok: false, error: 'notEnoughXp' });
    p.researched.push('kv1');
    p.credits = 10;
    expect(buyTank(p, 'kv1')).toEqual({ ok: false, error: 'notEnoughCredits' });
  });

  it('использует свободный опыт, когда опыта машины не хватает', () => {
    const p = newProfile();
    p.tankXp.ms1 = 50;
    p.freeXp = 1000;
    const topGun = getTank('ms1').guns[1]!;
    expect(researchModule(p, 'ms1', topGun.id).ok).toBe(true);
    expect(p.tankXp.ms1).toBe(0);
    expect(p.freeXp).toBe(1050 - topGun.xp);
    expect(TIER_XP[2]).toBeGreaterThan(0);
  });

  it('оборудование переставляется между слотами через склад', () => {
    const p = newProfile();
    p.credits = 100000;
    expect(mountEquipment(p, 'ms1', 0, 'rammer').ok).toBe(true);
    expect(p.tanks.ms1!.config.equipment[0]).toBe('rammer');
    expect(mountEquipment(p, 'ms1', 0, null).ok).toBe(true);
    expect(p.equipmentStock.rammer).toBe(1);
    expect(mountEquipment(p, 'leicht', 1, 'rammer').ok).toBe(true);
    expect(p.equipmentStock.rammer).toBe(0);
  });

  it('экипаж получает очки навыков за опыт', () => {
    const p = newProfile();
    applyRewards(p, 'ms1', reward(600, 0));
    expect(crewPoints(p, 'ms1').free).toBe(2);
    expect(trainCrew(p, 'ms1', 'loader').ok).toBe(true);
    expect(crewPoints(p, 'ms1').free).toBe(1);
  });
});

describe('сохранения', () => {
  it('экспорт и импорт возвращают тот же профиль', () => {
    const p = newProfile();
    p.credits = 12345;
    const back = importProfile(exportProfile(p));
    expect(back.credits).toBe(12345);
    expect(back.tanks.ms1).toBeDefined();
  });

  it('миграция чинит повреждённые поля и отбрасывает неизвестные танки', () => {
    const p = migrateProfile({
      schemaVersion: 1,
      credits: 'много',
      tanks: { ufo: {}, t34: { crewXp: 5 } },
      currentTank: 'ufo',
    });
    expect(p.credits).toBe(2500);
    expect(Object.keys(p.tanks)).toEqual(['t34']);
    expect(p.currentTank).toBe('t34');
    expect(p.tanks.t34!.config.crew.loader).toBe(0);
  });

  it('отклоняет не-сохранения и сохранения из будущей версии', () => {
    expect(() => importProfile('{"hello":1}')).toThrow();
    expect(() => migrateProfile({ schemaVersion: 999 })).toThrow();
  });

  it('LocalAdapter сохраняет и загружает профиль из IndexedDB', async () => {
    const a = new LocalAdapter();
    const p = newProfile();
    p.freeXp = 77;
    await a.save(p);
    const loaded = await a.load();
    expect(loaded?.freeXp).toBe(77);
    await a.clear();
    expect(await a.load()).toBeNull();
  });
});
