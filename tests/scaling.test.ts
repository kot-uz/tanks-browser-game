import { describe, expect, it } from 'vitest';
import { fitField } from '../src/engine/scaling';

describe('fitField', () => {
  it('вписывает квадратное поле в альбомный экран по высоте и центрирует', () => {
    const r = fitField(208, 208, { width: 1920, height: 1040, devicePixelRatio: 1 });
    expect(r.scale).toBe(5);
    expect(r.cssWidth).toBe(1040);
    expect(r.offsetX).toBe(440);
    expect(r.offsetY).toBe(0);
  });

  it('вписывает поле в портретный экран по ширине', () => {
    const r = fitField(208, 208, { width: 390, height: 844, devicePixelRatio: 3 });
    expect(r.cssWidth).toBe(390);
    expect(r.offsetX).toBe(0);
    expect(r.offsetY).toBe(227);
    expect(r.pixelWidth).toBe(1170);
  });

  it('не ломается на нулевой области и некорректном DPR', () => {
    const r = fitField(208, 208, { width: 0, height: 500, devicePixelRatio: 0 });
    expect(r.scale).toBe(0);
    expect(r.pixelWidth).toBe(0);
  });
});
