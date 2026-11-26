import { GRID } from '../game/constants';
import { parseMap, serializeMap } from '../game/map';

const PREFIX = 'T2D1:';

/** Компактный код карты для обмена: RLE поверх строкового формата ("12B" = 12 кирпичей). */
export function encodeMapCode(cells: Uint8Array): string {
  const flat = serializeMap(cells).join('');
  let out = '';
  for (let i = 0; i < flat.length;) {
    const ch = flat[i] as string;
    let n = 1;
    while (flat[i + n] === ch) n++;
    out += n > 1 ? `${n}${ch}` : ch;
    i += n;
  }
  return PREFIX + out;
}

/** Разбирает код карты; бросает ошибку при неверном формате. */
export function decodeMapCode(code: string): Uint8Array {
  const s = code.trim().replace(/\s+/g, '');
  if (!s.startsWith(PREFIX)) throw new Error('Bad map code prefix');
  let flat = '';
  const re = /(\d*)([.BSWFIb])/gy;
  const body = s.slice(PREFIX.length);
  let pos = 0;
  while (pos < body.length) {
    re.lastIndex = pos;
    const m = re.exec(body);
    if (!m) throw new Error('Bad map code');
    const n = m[1] ? Number(m[1]) : 1;
    if (n < 1 || flat.length + n > GRID * GRID) throw new Error('Bad map code length');
    flat += (m[2] as string).repeat(n);
    pos = re.lastIndex;
  }
  if (flat.length !== GRID * GRID) throw new Error('Bad map code length');
  const rows: string[] = [];
  for (let y = 0; y < GRID; y++) rows.push(flat.slice(y * GRID, (y + 1) * GRID));
  return parseMap(rows);
}
