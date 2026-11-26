import type { Nation } from '../game/types';

export const NATION_COLORS: Record<Nation, { body: string; light: string; dark: string }> = {
  ussr: { body: '#56703f', light: '#6f8c52', dark: '#3c4f2b' },
  germany: { body: '#6c737c', light: '#878e97', dark: '#4b5158' },
};

export const COLORS = {
  ground: '#1d222b',
  groundDot: 'rgba(255,255,255,0.025)',
  brick: '#a5532e',
  brickLight: '#c26a40',
  brickDark: '#6f3519',
  mortar: '#5a2a14',
  steel: '#8a939f',
  steelLight: '#b4bcc6',
  steelDark: '#5c636d',
  water: '#2a5f9e',
  waterLight: '#3f7cc2',
  forest: '#2f6e34',
  forestLight: '#3f8c44',
  forestDark: '#214d25',
  ice: '#c9e3f0',
  iceLight: '#eef8fd',
  track: '#23262b',
  trackLight: '#3a3e45',
  enemy: '#e5483d',
  player1: '#f3c64a',
  player2: '#5fd3c6',
  shellPlayer: '#ffe08a',
  shellEnemy: '#ff8a6b',
};
