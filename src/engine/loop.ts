/**
 * Игровой цикл с фиксированным шагом логики и рендером через requestAnimationFrame.
 * Рендер получает alpha - долю до следующего тика для интерполяции.
 */
export class FixedLoop {
  paused = false;
  private running = false;
  private acc = 0;
  private last = 0;
  private raf = 0;
  private readonly stepMs: number;

  constructor(
    private readonly onStep: () => void,
    private readonly onRender: (alpha: number, frameDt: number) => void,
    hz = 60,
  ) {
    this.stepMs = 1000 / hz;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    // Защита от «спирали смерти» после сворачивания вкладки.
    const elapsed = Math.min(250, now - this.last);
    this.last = now;
    if (!this.paused) {
      this.acc += elapsed;
      let steps = 0;
      while (this.acc >= this.stepMs && steps < 8) {
        this.onStep();
        this.acc -= this.stepMs;
        steps++;
      }
      if (steps === 8) this.acc = 0;
    }
    this.onRender(this.paused ? 1 : this.acc / this.stepMs, elapsed / 1000);
    this.raf = requestAnimationFrame(this.frame);
  };
}
