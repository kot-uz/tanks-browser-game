export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GameLayout {
  orientation: 'landscape' | 'portrait';
  field: Rect;
  left: Rect | null;
  right: Rect | null;
  top: Rect | null;
  bottom: Rect | null;
}

const PAD = 8;

/**
 * Раскладка экрана боя.
 * Альбом: поле по центру, панели слева и справа (HUD, на тач-устройствах - ещё и кнопки).
 * Портрет: HUD сверху, поле, снизу панель (на тач-устройствах - джойстик и огонь).
 */
export function computeLayout(width: number, height: number, touch: boolean): GameLayout {
  const w = Math.max(0, width);
  const h = Math.max(0, height);
  const sideMin = touch ? 150 : 190;
  const landscape = w >= h * 1.15 && w - 2 * sideMin >= h * 0.6;
  if (landscape) {
    const size = Math.max(0, Math.min(h - 2 * PAD, w - 2 * sideMin - 2 * PAD));
    const fx = Math.round((w - size) / 2);
    const fy = Math.round((h - size) / 2);
    return {
      orientation: 'landscape',
      field: { x: fx, y: fy, w: size, h: size },
      left: { x: 0, y: 0, w: fx, h },
      right: { x: fx + size, y: 0, w: w - fx - size, h },
      top: null,
      bottom: null,
    };
  }
  const topH = 52;
  // Снизу: HUD игрока и (на тач-устройствах) зона джойстика и кнопки огня.
  const bottomMin = touch ? 300 : 110;
  const size = Math.max(0, Math.min(w - 2 * PAD, h - topH - bottomMin - PAD));
  const fx = Math.round((w - size) / 2);
  const fy = topH;
  return {
    orientation: 'portrait',
    field: { x: fx, y: fy, w: size, h: size },
    left: null,
    right: null,
    top: { x: 0, y: 0, w, h: fy },
    bottom: { x: 0, y: fy + size, w, h: h - fy - size },
  };
}
