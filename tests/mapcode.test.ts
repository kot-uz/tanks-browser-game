import { describe, expect, it } from 'vitest';
import { GRID } from '../src/game/constants';
import { prepareMap } from '../src/game/map';
import { decodeMapCode, encodeMapCode } from '../src/levels/mapcode';
import { levelMap } from '../src/levels/campaign';

describe('код карты', () => {
  it('кодирование обратимо', () => {
    for (const n of [1, 2, 9, 20, 36]) {
      const cells = levelMap(n);
      const code = encodeMapCode(cells);
      expect(code.length).toBeLessThan(GRID * GRID);
      expect(Array.from(decodeMapCode(code))).toEqual(Array.from(cells));
    }
  });

  it('пустая карта даёт короткий код', () => {
    const code = encodeMapCode(prepareMap(new Uint8Array(GRID * GRID)));
    expect(code.length).toBeLessThan(120);
  });

  it('мусор отклоняется', () => {
    expect(() => decodeMapCode('hello')).toThrow();
    expect(() => decodeMapCode('T2D1:10B')).toThrow();
    expect(() => decodeMapCode('T2D1:676Bxyz')).toThrow();
    expect(() => decodeMapCode('T2D1:999B')).toThrow();
  });
});
