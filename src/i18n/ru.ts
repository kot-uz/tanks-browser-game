export const ru = {
  'app.title': 'Танчики 2D',
  'menu.play': 'Играть',
  'menu.hangar': 'Ангар',
  'menu.settings': 'Настройки',
  'menu.soon': 'Скоро',
  'menu.language': 'Язык',
  'menu.version': 'Версия {version}',
} as const;

export type MessageKey = keyof typeof ru;
