import type { HitSide } from './entities';
import type { Rng } from './rng';
import type { Armor, Dir, ShellKind } from './types';

export interface ShellProfile {
  penMul: number;
  damageMul: number;
  speedMul: number;
  /** Доля урона, которая проходит даже без пробития (фугас). */
  noPenDamage: number;
  /** Глубина разрушения кирпича (в субклетках). */
  brickDepth: number;
  /** Урон кирпичу за попадание (у кирпича 2 «жизни»). */
  brickDamage: number;
  breaksSteel: boolean;
}

export const SHELL_PROFILES: Record<ShellKind, ShellProfile> = {
  ap: {
    penMul: 1,
    damageMul: 1,
    speedMul: 1,
    noPenDamage: 0,
    brickDepth: 1,
    brickDamage: 1,
    breaksSteel: false,
  },
  apcr: {
    penMul: 1.4,
    damageMul: 1,
    speedMul: 1.3,
    noPenDamage: 0,
    brickDepth: 1,
    brickDamage: 1,
    breaksSteel: false,
  },
  he: {
    penMul: 0.5,
    damageMul: 1.25,
    speedMul: 0.85,
    noPenDamage: 0.3,
    brickDepth: 2,
    brickDamage: 2,
    breaksSteel: false,
  },
  cp: {
    penMul: 1.1,
    damageMul: 1.1,
    speedMul: 0.9,
    noPenDamage: 0,
    brickDepth: 1,
    brickDamage: 2,
    breaksSteel: true,
  },
};

/** Какой стороной танк встречает снаряд. */
export function hitSide(tankDir: Dir, shellDir: Dir): HitSide {
  if (tankDir === shellDir) return 'rear';
  if ((tankDir + 2) % 4 === shellDir) return 'front';
  return 'side';
}

export interface HitResult {
  side: HitSide;
  penetrated: boolean;
  damage: number;
}

/** Разброс ±15% для пробития и урона. */
export const SPREAD = 0.15;

export function resolveHit(
  shell: { dir: Dir; damage: number; penetration: number; kind: ShellKind },
  target: { dir: Dir; armor: Armor },
  rng: Rng,
): HitResult {
  const side = hitSide(target.dir, shell.dir);
  const armor = target.armor[side];
  const pen = shell.penetration * rng.range(1 - SPREAD, 1 + SPREAD);
  const roll = rng.range(1 - SPREAD, 1 + SPREAD);
  if (pen >= armor) {
    return { side, penetrated: true, damage: Math.max(1, Math.round(shell.damage * roll)) };
  }
  const noPen = SHELL_PROFILES[shell.kind].noPenDamage;
  return { side, penetrated: false, damage: Math.round(shell.damage * noPen * roll) };
}
