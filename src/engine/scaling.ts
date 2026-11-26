export interface Viewport {
  /** Размер области в CSS-пикселях. */
  width: number;
  height: number;
  devicePixelRatio: number;
}

export interface FitResult {
  /** CSS-пикселей на одну логическую единицу поля. */
  scale: number;
  /** Размер поля в CSS-пикселях. */
  cssWidth: number;
  cssHeight: number;
  /** Смещение поля внутри области (центрирование), CSS-пиксели. */
  offsetX: number;
  offsetY: number;
  /** Размер буфера canvas в физических пикселях. */
  pixelWidth: number;
  pixelHeight: number;
}

/** Вписывает логическое поле в область экрана с сохранением пропорций. */
export function fitField(fieldWidth: number, fieldHeight: number, viewport: Viewport): FitResult {
  const scale = Math.max(0, Math.min(viewport.width / fieldWidth, viewport.height / fieldHeight));
  const cssWidth = fieldWidth * scale;
  const cssHeight = fieldHeight * scale;
  const dpr = viewport.devicePixelRatio > 0 ? viewport.devicePixelRatio : 1;
  return {
    scale,
    cssWidth,
    cssHeight,
    offsetX: (viewport.width - cssWidth) / 2,
    offsetY: (viewport.height - cssHeight) / 2,
    pixelWidth: Math.round(cssWidth * dpr),
    pixelHeight: Math.round(cssHeight * dpr),
  };
}
