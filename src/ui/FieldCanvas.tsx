import { useEffect, useRef } from 'preact/hooks';
import { fitField } from '../engine/scaling';
import { FIELD_SIZE, FIELD_TILES, TILE } from '../game/constants';

/** Пустая сцена: поле 13×13, вписанное в доступную область с учётом DPR. */
export function FieldCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const fit = fitField(FIELD_SIZE, FIELD_SIZE, {
        width: host.clientWidth,
        height: host.clientHeight,
        devicePixelRatio: window.devicePixelRatio,
      });
      canvas.width = fit.pixelWidth;
      canvas.height = fit.pixelHeight;
      canvas.style.width = `${fit.cssWidth}px`;
      canvas.style.height = `${fit.cssHeight}px`;
      canvas.style.left = `${fit.offsetX}px`;
      canvas.style.top = `${fit.offsetY}px`;

      const k = fit.pixelWidth / FIELD_SIZE;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = '#1b2029';
      ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1 / k;
      ctx.beginPath();
      for (let i = 1; i < FIELD_TILES; i++) {
        ctx.moveTo(i * TILE, 0);
        ctx.lineTo(i * TILE, FIELD_SIZE);
        ctx.moveTo(0, i * TILE);
        ctx.lineTo(FIELD_SIZE, i * TILE);
      }
      ctx.stroke();
    };

    const observer = new ResizeObserver(draw);
    observer.observe(host);
    window.addEventListener('resize', draw);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, []);

  return (
    <div ref={hostRef} class="field-host" aria-hidden="true">
      <canvas ref={canvasRef} class="field-canvas" />
    </div>
  );
}
