import type { ConsumableKind, ShellKind } from '../../game/types';
import type { Localized } from './types';

/** Цена спецснаряда за штуку в зависимости от уровня танка. */
export function shellPrice(kind: ShellKind, tier: number): number {
  if (kind === 'ap') return 0;
  const base = kind === 'apcr' ? 20 : kind === 'he' ? 12 : 30;
  return Math.round(base * (1 + (tier - 1) * 0.6));
}

export const CONSUMABLES: readonly { id: ConsumableKind; name: Localized; price: number }[] = [
  { id: 'repair', name: { ru: 'Ремкомплект', en: 'Repair kit' }, price: 300 },
  { id: 'smoke', name: { ru: 'Дымовая завеса', en: 'Smoke screen' }, price: 250 },
  { id: 'adrenaline', name: { ru: 'Адреналин', en: 'Adrenaline' }, price: 350 },
];

export const CONSUMABLE_MAX = 2;
