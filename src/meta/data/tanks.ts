import type { Nation, TankClass, TankVisual } from '../../game/types';
import type {
  EngineModule,
  GunModule,
  Localized,
  ModuleType,
  SuspensionModule,
  TankData,
  TurretModule,
} from './types';

/** Опыт на исследование машины по уровню. */
export const TIER_XP = [0, 0, 300, 1200, 3500, 9000, 20000, 42000];
/** Цена машины по уровню. */
export const TIER_PRICE = [0, 0, 3500, 12000, 32000, 75000, 150000, 300000];

/** [название, калибр, урон, пробитие, перезарядка, скорость снаряда, стволов?, дульный тормоз?] */
type GunRow = [string, number, number, number, number, number, (1 | 2)?, boolean?];
/** [стиль, +HP, +броня лоб, +броня борт] */
type TurretRow = [TankVisual['turret'], number, number, number];

interface TankRow {
  id: string;
  name: Localized;
  nation: Nation;
  cls: TankClass;
  tier: number;
  row: number;
  parents: [string, ModuleType][];
  /** [HP, лоб, борт, корма, скорость] */
  hull: [number, number, number, number, number];
  turrets: TurretRow[];
  guns: GunRow[];
  /** [мощность стоковая, мощность топовая], л.с. */
  power: [number, number];
  description: Localized;
}

const HULL_STYLE: Record<TankClass, TankVisual['hull']> = {
  lt: 'light',
  mt: 'medium',
  ht: 'heavy',
  td: 'td',
};

const TURRET_NAMES: Localized[] = [
  { ru: 'Башня обр. 1', en: 'Turret Mk. 1' },
  { ru: 'Башня обр. 2', en: 'Turret Mk. 2' },
];
const CASEMATE: Localized = { ru: 'Рубка', en: 'Casemate' };
const ENGINE_NAMES: Localized[] = [
  { ru: 'Двигатель', en: 'Engine' },
  { ru: 'Форсированный двигатель', en: 'Uprated engine' },
];
const SUSPENSION_NAMES: Localized[] = [
  { ru: 'Ходовая', en: 'Suspension' },
  { ru: 'Усиленная ходовая', en: 'Reinforced suspension' },
];

const ROWS: TankRow[] = [
  // ---------------- СССР ----------------
  {
    id: 'ms1',
    name: { ru: 'МС-1', en: 'MS-1' },
    nation: 'ussr',
    cls: 'lt',
    tier: 1,
    row: 1,
    parents: [],
    hull: [150, 22, 16, 16, 50],
    turrets: [
      ['small', 0, 0, 0],
      ['round', 20, 4, 2],
    ],
    guns: [
      ['37 мм Гочкис-ПС', 37, 36, 32, 0.8, 170],
      ['45 мм 20К', 45, 47, 50, 1.0, 190],
    ],
    power: [35, 40],
    description: {
      ru: 'Первый советский серийный танк (1927). Лёгкий, тихоходный, но надёжный.',
      en: 'The first Soviet mass-produced tank (1927). Light and slow, but reliable.',
    },
  },
  {
    id: 't26',
    name: { ru: 'Т-26', en: 'T-26' },
    nation: 'ussr',
    cls: 'lt',
    tier: 2,
    row: 1,
    parents: [['ms1', 'gun']],
    hull: [190, 15, 15, 15, 52],
    turrets: [
      ['round', 0, 0, 0],
      ['round', 25, 5, 3],
    ],
    guns: [
      ['45 мм 20К', 45, 47, 50, 0.95, 190],
      ['45 мм 20К обр. 1938', 45, 50, 58, 0.9, 200],
    ],
    power: [90, 97],
    description: {
      ru: 'Самый массовый советский танк 1930-х годов, лицензионная версия британского «Виккерса».',
      en: 'The most numerous Soviet tank of the 1930s, a licensed Vickers design.',
    },
  },
  {
    id: 'bt2',
    name: { ru: 'БТ-2', en: 'BT-2' },
    nation: 'ussr',
    cls: 'lt',
    tier: 2,
    row: 0,
    parents: [['ms1', 'engine']],
    hull: [180, 13, 10, 10, 66],
    turrets: [
      ['small', 0, 0, 0],
      ['round', 20, 4, 2],
    ],
    guns: [
      ['37 мм Б-3', 37, 36, 42, 0.7, 190],
      ['45 мм 20К', 45, 47, 50, 0.95, 195],
    ],
    power: [400, 450],
    description: {
      ru: 'Быстроходный колёсно-гусеничный танк. Мог ездить без гусениц на колёсах.',
      en: 'A fast convertible tank that could drive on its road wheels without tracks.',
    },
  },
  {
    id: 'bt7',
    name: { ru: 'БТ-7', en: 'BT-7' },
    nation: 'ussr',
    cls: 'lt',
    tier: 3,
    row: 0,
    parents: [['bt2', 'gun']],
    hull: [240, 22, 13, 13, 68],
    turrets: [
      ['round', 0, 0, 0],
      ['round', 25, 6, 3],
    ],
    guns: [
      ['45 мм 20К', 45, 47, 52, 0.9, 200],
      ['45 мм 20К обр. 1938', 45, 55, 62, 0.85, 205],
    ],
    power: [450, 500],
    description: {
      ru: 'Развитие серии БТ: прочнее и быстрее. Участвовал в боях на Халхин-Голе.',
      en: 'A sturdier and faster BT, fought at Khalkhin Gol.',
    },
  },
  {
    id: 't46',
    name: { ru: 'Т-46', en: 'T-46' },
    nation: 'ussr',
    cls: 'lt',
    tier: 3,
    row: 1,
    parents: [['t26', 'gun']],
    hull: [250, 20, 15, 15, 60],
    turrets: [
      ['round', 0, 0, 0],
      ['box', 30, 6, 4],
    ],
    guns: [
      ['45 мм 20К', 45, 47, 52, 0.9, 200],
      ['76 мм ПС-3', 76, 85, 45, 1.4, 180],
    ],
    power: [300, 330],
    description: {
      ru: 'Опытный колёсно-гусеничный танк на базе Т-26. Выпущен малой серией.',
      en: 'An experimental wheel-cum-track tank based on the T-26, built in small numbers.',
    },
  },
  {
    id: 't28',
    name: { ru: 'Т-28', en: 'T-28' },
    nation: 'ussr',
    cls: 'mt',
    tier: 4,
    row: 1,
    parents: [['t46', 'gun']],
    hull: [360, 30, 20, 20, 48],
    turrets: [
      ['box', 0, 0, 0],
      ['big', 35, 10, 5],
    ],
    guns: [
      ['76 мм КТ-28', 76, 90, 46, 1.4, 185],
      ['2× 45 мм 20К', 45, 55, 60, 1.0, 200, 2],
      ['57 мм ЗиС-4', 57, 75, 100, 1.1, 230],
    ],
    power: [500, 550],
    description: {
      ru: 'Трёхбашенный средний танк. В игре вместо пулемётных башен доступна двухорудийная установка.',
      en: 'A three-turreted medium tank. In-game it can mount a twin-gun turret instead of MG turrets.',
    },
  },
  {
    id: 'a20',
    name: { ru: 'А-20', en: 'A-20' },
    nation: 'ussr',
    cls: 'lt',
    tier: 4,
    row: 0,
    parents: [['bt7', 'gun']],
    hull: [330, 25, 20, 20, 70],
    turrets: [
      ['round', 0, 0, 0],
      ['round', 30, 8, 4],
    ],
    guns: [
      ['45 мм 20К', 45, 47, 55, 0.8, 205],
      ['76 мм Л-11', 76, 90, 65, 1.3, 205],
    ],
    power: [500, 520],
    description: {
      ru: 'Опытный танк конструктора Кошкина - прямой предшественник Т-34.',
      en: "Koshkin's prototype and the direct predecessor of the T-34.",
    },
  },
  {
    id: 'su85b',
    name: { ru: 'СУ-85Б', en: 'SU-85B' },
    nation: 'ussr',
    cls: 'td',
    tier: 4,
    row: 3,
    parents: [['t46', 'turret']],
    hull: [330, 45, 25, 20, 44],
    turrets: [['none', 0, 0, 0]],
    guns: [
      ['76 мм Ф-34', 76, 95, 80, 1.4, 210],
      ['57 мм ЗиС-2', 57, 85, 110, 1.1, 250],
    ],
    power: [190, 210],
    description: {
      ru: 'Проект лёгкой самоходки на базе Т-70. Низкий силуэт и мощное для уровня орудие.',
      en: 'A light SPG project on the T-70 chassis: low profile, strong gun for its tier.',
    },
  },
  {
    id: 't34',
    name: { ru: 'Т-34', en: 'T-34' },
    nation: 'ussr',
    cls: 'mt',
    tier: 5,
    row: 1,
    parents: [
      ['t28', 'gun'],
      ['a20', 'engine'],
    ],
    hull: [480, 55, 45, 40, 55],
    turrets: [
      ['box', 0, 0, 0],
      ['box', 40, 10, 5],
    ],
    guns: [
      ['76 мм Ф-34', 76, 100, 80, 1.25, 220],
      ['57 мм ЗиС-4', 57, 90, 112, 1.0, 250],
    ],
    power: [500, 520],
    description: {
      ru: 'Легендарный средний танк: наклонная броня, дизель В-2 и широкие гусеницы.',
      en: 'The legendary medium tank: sloped armour, V-2 diesel and wide tracks.',
    },
  },
  {
    id: 'kv1',
    name: { ru: 'КВ-1', en: 'KV-1' },
    nation: 'ussr',
    cls: 'ht',
    tier: 5,
    row: 2,
    parents: [['t28', 'turret']],
    hull: [640, 80, 75, 65, 38],
    turrets: [
      ['big', 0, 0, 0],
      ['big', 50, 15, 10],
    ],
    guns: [
      ['76 мм Ф-32', 76, 100, 75, 1.4, 210],
      ['85 мм Ф-30', 85, 140, 120, 1.8, 230],
    ],
    power: [600, 650],
    description: {
      ru: 'Тяжёлый танк 1941 года, почти неуязвимый для немецких противотанковых пушек того времени.',
      en: 'A 1941 heavy tank that was almost immune to the German anti-tank guns of the time.',
    },
  },
  {
    id: 'su85',
    name: { ru: 'СУ-85', en: 'SU-85' },
    nation: 'ussr',
    cls: 'td',
    tier: 5,
    row: 3,
    parents: [['su85b', 'gun']],
    hull: [470, 60, 45, 40, 48],
    turrets: [['none', 0, 0, 0]],
    guns: [
      ['76 мм С-54', 76, 105, 100, 1.4, 230],
      ['85 мм Д-5С', 85, 150, 125, 1.7, 240],
    ],
    power: [500, 520],
    description: {
      ru: 'Самоходка на базе Т-34 с 85-мм пушкой для борьбы с «Тиграми» и «Пантерами».',
      en: 'A T-34-based tank destroyer with an 85 mm gun to fight Tigers and Panthers.',
    },
  },
  {
    id: 't34_85',
    name: { ru: 'Т-34-85', en: 'T-34-85' },
    nation: 'ussr',
    cls: 'mt',
    tier: 6,
    row: 1,
    parents: [['t34', 'gun']],
    hull: [640, 60, 50, 45, 55],
    turrets: [
      ['round', 0, 0, 0],
      ['big', 50, 15, 8],
    ],
    guns: [
      ['85 мм ЗиС-С-53', 85, 160, 130, 1.4, 260],
      ['85 мм Д-5Т', 85, 160, 140, 1.35, 260, 1, true],
    ],
    power: [500, 520],
    description: {
      ru: 'Т-34 с новой трёхместной башней и 85-мм пушкой - главный танк 1944-1945 годов.',
      en: 'The T-34 with a new three-man turret and 85 mm gun, the main tank of 1944-1945.',
    },
  },
  {
    id: 'kv85',
    name: { ru: 'КВ-85', en: 'KV-85' },
    nation: 'ussr',
    cls: 'ht',
    tier: 6,
    row: 2,
    parents: [['kv1', 'gun']],
    hull: [820, 100, 75, 65, 38],
    turrets: [
      ['big', 0, 0, 0],
      ['big', 60, 20, 10],
    ],
    guns: [
      ['85 мм Д-5Т', 85, 160, 130, 1.6, 250],
      ['122 мм Д-25Т', 122, 290, 175, 2.6, 230, 1, true],
    ],
    power: [600, 650],
    description: {
      ru: 'Переходная модель между КВ-1 и ИС: корпус КВ и башня с 85-мм орудием.',
      en: 'A stopgap between the KV-1 and IS: KV hull with an 85 mm turret.',
    },
  },
  {
    id: 'su100',
    name: { ru: 'СУ-100', en: 'SU-100' },
    nation: 'ussr',
    cls: 'td',
    tier: 6,
    row: 3,
    parents: [['su85', 'gun']],
    hull: [610, 80, 50, 45, 48],
    turrets: [['none', 0, 0, 0]],
    guns: [
      ['85 мм Д-5С', 85, 160, 135, 1.6, 250],
      ['100 мм Д-10С', 100, 230, 175, 2.0, 270],
    ],
    power: [500, 520],
    description: {
      ru: 'Одна из лучших самоходок войны: 100-мм пушка пробивала «Пантеру» в лоб.',
      en: 'One of the best tank destroyers of the war: its 100 mm gun could defeat a Panther frontally.',
    },
  },
  // ---------------- Германия ----------------
  {
    id: 'leicht',
    name: { ru: 'Leichttraktor', en: 'Leichttraktor' },
    nation: 'germany',
    cls: 'lt',
    tier: 1,
    row: 1,
    parents: [],
    hull: [150, 18, 14, 14, 46],
    turrets: [
      ['small', 0, 0, 0],
      ['round', 20, 4, 2],
    ],
    guns: [
      ['3,7 cm KwK L/45', 37, 36, 34, 0.75, 175],
      ['3,7 cm PaK L/45', 37, 40, 40, 0.75, 185],
    ],
    power: [100, 110],
    description: {
      ru: 'Опытный «лёгкий трактор» 1928 года, испытывавшийся в СССР на полигоне под Казанью.',
      en: 'A 1928 "light tractor" prototype, tested in the USSR near Kazan.',
    },
  },
  {
    id: 'pz2',
    name: { ru: 'Pz.Kpfw. II', en: 'Pz.Kpfw. II' },
    nation: 'germany',
    cls: 'lt',
    tier: 2,
    row: 1,
    parents: [['leicht', 'gun']],
    hull: [200, 20, 14, 14, 54],
    turrets: [
      ['small', 0, 0, 0],
      ['round', 25, 6, 3],
    ],
    guns: [
      ['2 cm KwK 30', 20, 22, 30, 0.35, 200],
      ['3,7 cm KwK 36 L/45', 37, 40, 45, 0.75, 190],
    ],
    power: [140, 150],
    description: {
      ru: 'Лёгкий танк начала войны. Скорострельная 20-мм пушка компенсировала слабый урон.',
      en: 'An early-war light tank whose rapid 20 mm gun made up for low damage.',
    },
  },
  {
    id: 'pz35t',
    name: { ru: 'Pz.Kpfw. 35(t)', en: 'Pz.Kpfw. 35(t)' },
    nation: 'germany',
    cls: 'lt',
    tier: 2,
    row: 0,
    parents: [['leicht', 'engine']],
    hull: [210, 25, 16, 16, 48],
    turrets: [
      ['round', 0, 0, 0],
      ['box', 25, 5, 3],
    ],
    guns: [
      ['3,7 cm KwK 34(t)', 37, 40, 40, 0.8, 185],
      ['3,7 cm KwK 38(t)', 37, 42, 50, 0.8, 195],
    ],
    power: [120, 130],
    description: {
      ru: 'Чехословацкий LT vz. 35, служивший в вермахте после 1939 года.',
      en: 'The Czechoslovak LT vz. 35, used by the Wehrmacht after 1939.',
    },
  },
  {
    id: 'pz38t',
    name: { ru: 'Pz.Kpfw. 38(t)', en: 'Pz.Kpfw. 38(t)' },
    nation: 'germany',
    cls: 'lt',
    tier: 3,
    row: 0,
    parents: [['pz35t', 'gun']],
    hull: [250, 25, 16, 16, 56],
    turrets: [
      ['round', 0, 0, 0],
      ['box', 30, 8, 4],
    ],
    guns: [
      ['3,7 cm KwK 38(t)', 37, 42, 50, 0.75, 200],
      ['4,7 cm KwK(t)', 47, 60, 65, 1.0, 205],
    ],
    power: [125, 150],
    description: {
      ru: 'Надёжный чешский танк, позже ставший основой для «Мардера» и «Хетцера».',
      en: 'A reliable Czech tank that later became the basis for the Marder and Hetzer.',
    },
  },
  {
    id: 'pz3e',
    name: { ru: 'Pz.Kpfw. III Ausf. E', en: 'Pz.Kpfw. III Ausf. E' },
    nation: 'germany',
    cls: 'mt',
    tier: 3,
    row: 1,
    parents: [['pz2', 'gun']],
    hull: [290, 30, 30, 20, 50],
    turrets: [
      ['box', 0, 0, 0],
      ['box', 30, 8, 4],
    ],
    guns: [
      ['3,7 cm KwK 36 L/46,5', 37, 42, 52, 0.8, 200],
      ['2× 3,7 cm KwK 36', 37, 42, 52, 0.85, 200, 2],
      ['5 cm KwK 38 L/42', 50, 65, 70, 1.0, 215],
    ],
    power: [300, 320],
    description: {
      ru: 'Основной средний танк начала войны. В игре доступна экспериментальная двухорудийная башня.',
      en: 'The main early-war medium tank. In-game it can mount an experimental twin-gun turret.',
    },
  },
  {
    id: 'pz4d',
    name: { ru: 'Pz.Kpfw. IV Ausf. D', en: 'Pz.Kpfw. IV Ausf. D' },
    nation: 'germany',
    cls: 'mt',
    tier: 4,
    row: 1,
    parents: [['pz3e', 'gun']],
    hull: [370, 30, 30, 20, 48],
    turrets: [
      ['box', 0, 0, 0],
      ['big', 35, 10, 5],
    ],
    guns: [
      ['7,5 cm KwK 37 L/24', 75, 100, 45, 1.4, 180],
      ['5 cm KwK 39 L/60', 50, 70, 90, 0.95, 240],
    ],
    power: [300, 320],
    description: {
      ru: 'Ранняя «четвёрка» с короткой 75-мм пушкой поддержки пехоты.',
      en: 'An early Panzer IV with a short 75 mm infantry support gun.',
    },
  },
  {
    id: 'marder2',
    name: { ru: 'Marder II', en: 'Marder II' },
    nation: 'germany',
    cls: 'td',
    tier: 4,
    row: 3,
    parents: [['pz38t', 'gun']],
    hull: [300, 30, 15, 15, 50],
    turrets: [['none', 0, 0, 0]],
    guns: [
      ['7,62 cm PaK 36(r)', 76, 110, 100, 1.5, 230],
      ['7,5 cm PaK 40 L/46', 75, 110, 110, 1.45, 240, 1, true],
    ],
    power: [140, 150],
    description: {
      ru: 'Самоходная пушка на шасси Pz. II: мощное орудие и почти нет брони.',
      en: 'A self-propelled gun on the Pz. II chassis: strong gun, almost no armour.',
    },
  },
  {
    id: 'pz4h',
    name: { ru: 'Pz.Kpfw. IV Ausf. H', en: 'Pz.Kpfw. IV Ausf. H' },
    nation: 'germany',
    cls: 'mt',
    tier: 5,
    row: 1,
    parents: [['pz4d', 'gun']],
    hull: [500, 80, 30, 20, 48],
    turrets: [
      ['big', 0, 0, 0],
      ['big', 40, 10, 5],
    ],
    guns: [
      ['7,5 cm KwK 40 L/43', 75, 110, 105, 1.2, 240, 1, true],
      ['7,5 cm KwK 40 L/48', 75, 110, 115, 1.15, 250, 1, true],
    ],
    power: [300, 320],
    description: {
      ru: 'Самая массовая модификация Pz. IV с длинноствольной 75-мм пушкой и экранами.',
      en: 'The most numerous Pz. IV variant, with a long 75 mm gun and side skirts.',
    },
  },
  {
    id: 'stug3g',
    name: { ru: 'StuG III Ausf. G', en: 'StuG III Ausf. G' },
    nation: 'germany',
    cls: 'td',
    tier: 5,
    row: 3,
    parents: [['marder2', 'gun']],
    hull: [470, 80, 30, 30, 46],
    turrets: [['none', 0, 0, 0]],
    guns: [
      ['7,5 cm StuK 40 L/43', 75, 110, 105, 1.3, 240, 1, true],
      ['7,5 cm StuK 40 L/48', 75, 115, 118, 1.25, 250, 1, true],
    ],
    power: [300, 320],
    description: {
      ru: 'Самая массовая немецкая бронемашина войны: низкая рубка и точная пушка.',
      en: "Germany's most produced armoured vehicle of the war: low casemate and an accurate gun.",
    },
  },
  {
    id: 'tiger1',
    name: { ru: 'Tiger I', en: 'Tiger I' },
    nation: 'germany',
    cls: 'ht',
    tier: 6,
    row: 2,
    parents: [['pz4h', 'turret']],
    hull: [860, 100, 80, 80, 38],
    turrets: [
      ['big', 0, 0, 0],
      ['big', 60, 20, 10],
    ],
    guns: [
      ['7,5 cm KwK 42 L/70', 75, 135, 150, 1.4, 290, 1, true],
      ['8,8 cm KwK 36 L/56', 88, 220, 150, 2.1, 260, 1, true],
    ],
    power: [650, 700],
    description: {
      ru: 'Знаменитый тяжёлый танк с 88-мм пушкой. Толстая, но не наклонная броня.',
      en: 'The famous heavy tank with an 88 mm gun. Thick but unsloped armour.',
    },
  },
  {
    id: 'panther',
    name: { ru: 'Panther', en: 'Panther' },
    nation: 'germany',
    cls: 'mt',
    tier: 6,
    row: 1,
    parents: [['pz4h', 'gun']],
    hull: [680, 85, 45, 40, 52],
    turrets: [
      ['big', 0, 0, 0],
      ['big', 45, 15, 8],
    ],
    guns: [
      ['7,5 cm KwK 40 L/48', 75, 115, 118, 1.15, 250, 1, true],
      ['7,5 cm KwK 42 L/70', 75, 135, 165, 1.3, 300, 1, true],
    ],
    power: [650, 700],
    description: {
      ru: 'Ответ на Т-34: наклонная лобовая броня и очень пробивная длинная 75-мм пушка.',
      en: 'The answer to the T-34: sloped frontal armour and a very high-penetration long 75 mm gun.',
    },
  },
  {
    id: 'jagdpz4',
    name: { ru: 'Jagdpanzer IV', en: 'Jagdpanzer IV' },
    nation: 'germany',
    cls: 'td',
    tier: 6,
    row: 3,
    parents: [['stug3g', 'gun']],
    hull: [600, 80, 40, 30, 46],
    turrets: [['none', 0, 0, 0]],
    guns: [
      ['7,5 cm PaK 39 L/48', 75, 120, 120, 1.3, 260, 1, true],
      ['7,5 cm PaK 42 L/70', 75, 140, 170, 1.35, 300, 1, true],
    ],
    power: [300, 320],
    description: {
      ru: 'Низкий истребитель танков на шасси Pz. IV с отлично наклонённой бронёй.',
      en: 'A low tank destroyer on the Pz. IV chassis with well-sloped armour.',
    },
  },
];

function nextTierXp(tier: number): number {
  return TIER_XP[Math.min(tier + 1, TIER_XP.length - 1)] ?? 50000;
}

function round(v: number, step: number): number {
  return Math.max(step, Math.round(v / step) * step);
}

function buildTank(r: TankRow): TankData {
  const nxp = nextTierXp(r.tier);
  const price = TIER_PRICE[r.tier] ?? 0;
  const modPrice = (k: number) => round(Math.max(300, price, 2000) * k, 50);
  const guns: GunModule[] = r.guns.map((g, level) => {
    const [name, caliber, damage, penetration, reload, shellSpeed, barrels = 1, brake = false] = g;
    const last = level === r.guns.length - 1;
    return {
      id: `${r.id}:gun${level}`,
      type: 'gun',
      tankId: r.id,
      level,
      name: { ru: name, en: name.replace(' мм ', ' mm ') },
      xp: level === 0 ? 0 : round(nxp * (last ? 0.3 : 0.2), 10),
      price: level === 0 ? 0 : modPrice(last ? 0.15 : 0.1),
      caliber,
      damage,
      penetration,
      reload,
      shellSpeed,
      barrels,
      muzzleBrake: brake,
      ammoCapacity: {
        apcr: 8 + r.tier,
        he: 8 + r.tier,
        cp: caliber >= 75 ? 4 + Math.floor(r.tier / 2) : 0,
      },
    };
  });
  const turrets: TurretModule[] = r.turrets.map(([style, hp, front, side], level) => ({
    id: `${r.id}:turret${level}`,
    type: 'turret',
    tankId: r.id,
    level,
    name: style === 'none' ? CASEMATE : (TURRET_NAMES[level] as typeof CASEMATE),
    xp: level === 0 ? 0 : round(nxp * 0.15, 10),
    price: level === 0 ? 0 : modPrice(0.08),
    hp,
    armor: { front, side, rear: 0 },
    style,
  }));
  const engines: EngineModule[] = r.power.map((power, level) => ({
    id: `${r.id}:engine${level}`,
    type: 'engine',
    tankId: r.id,
    level,
    name: ENGINE_NAMES[level] as typeof CASEMATE,
    xp: level === 0 ? 0 : round(nxp * 0.1, 10),
    price: level === 0 ? 0 : modPrice(0.06),
    power,
    speedMul: level === 0 ? 1 : 1.1,
  }));
  const suspensions: SuspensionModule[] = [0, 1].map((level) => ({
    id: `${r.id}:suspension${level}`,
    type: 'suspension',
    tankId: r.id,
    level,
    name: SUSPENSION_NAMES[level] as typeof CASEMATE,
    xp: level === 0 ? 0 : round(nxp * 0.06, 10),
    price: level === 0 ? 0 : modPrice(0.04),
    hp: level === 0 ? 0 : Math.round(r.hull[0] * 0.06),
    speedMul: level === 0 ? 1 : 1.03,
  }));
  const [hp, front, side, rear, speed] = r.hull;
  return {
    id: r.id,
    name: r.name,
    nation: r.nation,
    cls: r.cls,
    tier: r.tier,
    price,
    xp: TIER_XP[r.tier] ?? 0,
    parents: r.parents.map(([tank, via]) => ({ tank, via })),
    row: r.row,
    hull: { hp, armor: { front, side, rear }, speed, style: HULL_STYLE[r.cls] },
    guns,
    turrets,
    engines,
    suspensions,
    description: r.description,
    premium: false,
  };
}

export const TANKS: readonly TankData[] = ROWS.map(buildTank);
export const TANKS_BY_ID: ReadonlyMap<string, TankData> = new Map(TANKS.map((t) => [t.id, t]));
export const NATIONS = ['ussr', 'germany'] as const;
export const STARTER_TANKS: readonly string[] = ['ms1', 'leicht'];

export function getTank(id: string): TankData {
  const t = TANKS_BY_ID.get(id);
  if (!t) throw new Error(`Unknown tank: ${id}`);
  return t;
}

/** Дочерние машины в дереве. */
export function childrenOf(id: string): TankData[] {
  return TANKS.filter((t) => t.parents.some((p) => p.tank === id));
}
