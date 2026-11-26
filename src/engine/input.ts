import { CONSUMABLE_KINDS, type Dir, type PlayerCommand, type ShellKind } from '../game/types';

export type Action =
  | 'up'
  | 'right'
  | 'down'
  | 'left'
  | 'fire'
  | 'shellNext'
  | 'shellPrev'
  | 'cons1'
  | 'cons2'
  | 'cons3'
  | 'pause';

export const ACTIONS: readonly Action[] = [
  'up',
  'right',
  'down',
  'left',
  'fire',
  'shellNext',
  'shellPrev',
  'cons1',
  'cons2',
  'cons3',
  'pause',
];

const DIR_ACTIONS: readonly Action[] = ['up', 'right', 'down', 'left'];

export type KeyMap = Record<Action, string[]>;

export const DEFAULT_KEYS_SOLO: KeyMap = {
  up: ['KeyW', 'ArrowUp'],
  right: ['KeyD', 'ArrowRight'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  fire: ['Space', 'KeyJ', 'Enter'],
  shellNext: ['KeyE'],
  shellPrev: ['KeyQ'],
  cons1: ['Digit1'],
  cons2: ['Digit2'],
  cons3: ['Digit3'],
  pause: ['Escape', 'KeyP'],
};

export const DEFAULT_KEYS_COOP: [KeyMap, KeyMap] = [
  {
    up: ['KeyW'],
    right: ['KeyD'],
    down: ['KeyS'],
    left: ['KeyA'],
    fire: ['Space'],
    shellNext: ['KeyE'],
    shellPrev: ['KeyQ'],
    cons1: ['Digit1'],
    cons2: ['Digit2'],
    cons3: ['Digit3'],
    pause: ['Escape', 'KeyP'],
  },
  {
    up: ['ArrowUp'],
    right: ['ArrowRight'],
    down: ['ArrowDown'],
    left: ['ArrowLeft'],
    fire: ['Enter', 'NumpadEnter', 'Numpad0'],
    shellNext: ['ShiftRight'],
    shellPrev: ['ControlRight'],
    cons1: ['Numpad1'],
    cons2: ['Numpad2'],
    cons3: ['Numpad3'],
    pause: [],
  },
];

/** Состояние управления одного игрока, которое наполняют разные источники. */
export class PlayerInput {
  /** Нажатые направления в порядке нажатия: побеждает последнее. */
  private dirStack: Dir[] = [];
  private held = new Set<string>();
  private pulses = new Set<Action>();
  /** Внешние источники (тач, геймпад) пишут сюда каждый кадр. */
  externalDir: Dir | null = null;
  externalFire = false;
  private pendingShell: ShellKind | null = null;

  press(source: string, action: Action): void {
    const key = `${source}:${action}`;
    if (this.held.has(key)) return;
    this.held.add(key);
    const di = DIR_ACTIONS.indexOf(action);
    if (di >= 0) {
      this.dirStack = this.dirStack.filter((d) => d !== di);
      this.dirStack.push(di as Dir);
    } else {
      this.pulses.add(action);
    }
  }

  release(source: string, action: Action): void {
    const key = `${source}:${action}`;
    if (!this.held.delete(key)) return;
    const di = DIR_ACTIONS.indexOf(action);
    if (di >= 0) {
      const stillHeld = [...this.held].some((k) => k.endsWith(`:${action}`));
      if (!stillHeld) this.dirStack = this.dirStack.filter((d) => d !== di);
    }
  }

  selectShell(kind: ShellKind): void {
    this.pendingShell = kind;
  }

  pulse(action: Action): void {
    this.pulses.add(action);
  }

  isHeld(action: Action): boolean {
    for (const k of this.held) if (k.endsWith(`:${action}`)) return true;
    return false;
  }

  releaseAll(): void {
    this.held.clear();
    this.dirStack = [];
    this.externalDir = null;
    this.externalFire = false;
  }

  /** Есть ли разовое нажатие (и сбросить его). */
  takePulse(action: Action): boolean {
    return this.pulses.delete(action);
  }

  /** Команда на один тик. Разовые действия сбрасываются. */
  command(): PlayerCommand {
    const dir =
      this.dirStack.length > 0
        ? (this.dirStack[this.dirStack.length - 1] as Dir)
        : this.externalDir;
    const cmd: PlayerCommand = { dir, fire: this.isHeld('fire') || this.externalFire };
    if (this.pulses.delete('fire')) cmd.fire = true;
    if (this.pendingShell) {
      cmd.shell = this.pendingShell;
      this.pendingShell = null;
    }
    if (this.pulses.delete('shellNext')) cmd.shellCycle = 1;
    else if (this.pulses.delete('shellPrev')) cmd.shellCycle = -1;
    for (let i = 0; i < 3; i++) {
      if (this.pulses.delete(`cons${i + 1}` as Action)) cmd.consumable = CONSUMABLE_KINDS[i];
    }
    return cmd;
  }
}

/** Клавиатура: раскладывает нажатия по игрокам согласно раскладкам. */
export class KeyboardSource {
  private readonly lookup = new Map<string, { player: number; action: Action }[]>();

  constructor(
    private readonly players: PlayerInput[],
    keymaps: readonly KeyMap[],
    private readonly onPause: () => void,
  ) {
    keymaps.forEach((map, player) => {
      for (const action of ACTIONS) {
        for (const code of map[action]) {
          const list = this.lookup.get(code) ?? [];
          list.push({ player, action });
          this.lookup.set(code, list);
        }
      }
    });
  }

  attach(target: Window = window): () => void {
    const down = (e: KeyboardEvent) => {
      const binds = this.lookup.get(e.code);
      if (!binds) return;
      e.preventDefault();
      if (e.repeat) return;
      for (const { player, action } of binds) {
        if (action === 'pause') this.onPause();
        else this.players[player]?.press(`kb:${e.code}`, action);
      }
    };
    const up = (e: KeyboardEvent) => {
      const binds = this.lookup.get(e.code);
      if (!binds) return;
      for (const { player, action } of binds) this.players[player]?.release(`kb:${e.code}`, action);
    };
    const blur = () => this.players.forEach((p) => p.releaseAll());
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', blur);
    return () => {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', blur);
    };
  }
}

/** Геймпады (стандартная раскладка). Опрашиваются каждый кадр. */
export class GamepadSource {
  private prev = new Map<number, boolean[]>();

  constructor(
    private readonly players: PlayerInput[],
    private readonly onPause: () => void,
  ) {}

  poll(): void {
    const pads =
      typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let padIndex = 0;
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const player = this.players.length > 1 ? this.players[padIndex] : this.players[0];
      padIndex++;
      if (!player) continue;
      const pressed = pad.buttons.map((b) => b.pressed);
      const prev = this.prev.get(pad.index) ?? [];
      const edge = (i: number) => pressed[i] === true && prev[i] !== true;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      let dir: Dir | null = null;
      if (pressed[12]) dir = 0;
      else if (pressed[15]) dir = 1;
      else if (pressed[13]) dir = 2;
      else if (pressed[14]) dir = 3;
      else if (Math.max(Math.abs(ax), Math.abs(ay)) > 0.45) {
        dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : ay > 0 ? 2 : 0;
      }
      player.externalDir = dir;
      player.externalFire = pressed[0] === true || pressed[7] === true;
      if (edge(5)) player.pulse('shellNext');
      if (edge(4)) player.pulse('shellPrev');
      if (edge(2)) player.pulse('cons1');
      if (edge(3)) player.pulse('cons2');
      if (edge(1)) player.pulse('cons3');
      if (edge(9)) this.onPause();
      this.prev.set(pad.index, pressed);
    }
  }
}
