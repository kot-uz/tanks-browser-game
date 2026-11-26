import type { Localized } from './types';

export type EquipmentId = 'rammer' | 'stabilizer' | 'plates' | 'turbo' | 'reinforced';

export interface EquipmentData {
  id: EquipmentId;
  name: Localized;
  description: Localized;
  price: number;
}

export const EQUIPMENT: readonly EquipmentData[] = [
  {
    id: 'rammer',
    name: { ru: 'Досылатель', en: 'Gun rammer' },
    description: { ru: 'Перезарядка быстрее на 10%', en: '10% faster reload' },
    price: 6000,
  },
  {
    id: 'stabilizer',
    name: { ru: 'Стабилизатор', en: 'Stabilizer' },
    description: { ru: 'Скорость снаряда +15%', en: '+15% shell velocity' },
    price: 4000,
  },
  {
    id: 'plates',
    name: { ru: 'Противокумулятивные экраны', en: 'Spaced armour' },
    description: { ru: 'Броня борта и кормы +20%', en: '+20% side and rear armour' },
    price: 5000,
  },
  {
    id: 'turbo',
    name: { ru: 'Турбонаддув', en: 'Turbocharger' },
    description: { ru: 'Скорость хода +8%', en: '+8% top speed' },
    price: 5000,
  },
  {
    id: 'reinforced',
    name: { ru: 'Усиленные узлы', en: 'Reinforced components' },
    description: { ru: 'Прочность +8%', en: '+8% hit points' },
    price: 7000,
  },
];

export const EQUIPMENT_BY_ID: ReadonlyMap<EquipmentId, EquipmentData> = new Map(
  EQUIPMENT.map((e) => [e.id, e]),
);

export const EQUIPMENT_SLOTS = 3;
