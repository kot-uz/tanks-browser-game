import type { GameEvent } from '../game/entities';

type Ctx = AudioContext;

/**
 * Звук: эффекты синтезируются на лету (шум + осцилляторы), музыка - простой процедурный цикл.
 * AudioContext создаётся только после первого жеста пользователя (требование браузеров).
 */
export class AudioEngine {
  private ctx: Ctx | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>();
  private sfxVolume = 0.7;
  private musicVolume = 0.4;
  private musicMode: 'off' | 'menu' | 'battle' = 'off';
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private step = 0;

  /** Вызывать из обработчика жеста (клик/тач/клавиша). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const master = this.ctx.createGain();
    master.connect(this.ctx.destination);
    const comp = this.ctx.createDynamicsCompressor();
    comp.connect(master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(comp);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVolume * 0.35;
    this.musicGain.connect(comp);
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    if (this.musicMode !== 'off') this.startMusic();
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
    if (this.musicGain) this.musicGain.gain.value = music * 0.35;
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  private throttle(key: string, ms: number): boolean {
    const now = performance.now();
    if (now - (this.last.get(key) ?? 0) < ms) return false;
    this.last.set(key, now);
    return true;
  }

  private noiseBurst(
    dur: number,
    freq: number,
    q: number,
    vol: number,
    type: BiquadFilterType = 'lowpass',
    sweepTo?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.sfxGain || this.sfxVolume <= 0) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  private tone(
    freq: number,
    dur: number,
    vol: number,
    type: OscillatorType = 'sine',
    slideTo?: number,
    delay = 0,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  shot(enemy: boolean): void {
    if (!this.throttle(enemy ? 'shotE' : 'shotP', 40)) return;
    const v = enemy ? 0.25 : 0.4;
    this.noiseBurst(0.18, 1800, 0.7, v, 'lowpass', 300);
    this.tone(enemy ? 120 : 140, 0.16, v * 0.9, 'triangle', 50);
  }

  hit(penetrated: boolean): void {
    if (!this.throttle('hit', 30)) return;
    if (penetrated) {
      this.noiseBurst(0.22, 2500, 1, 0.35, 'bandpass', 600);
      this.tone(220, 0.15, 0.2, 'square', 90);
    } else {
      this.tone(1400, 0.25, 0.18, 'triangle', 1700);
      this.tone(2100, 0.18, 0.08, 'sine');
    }
  }

  explosion(big: boolean): void {
    if (!this.throttle('boom', 50)) return;
    this.noiseBurst(big ? 1.1 : 0.7, big ? 900 : 1200, 0.5, big ? 0.7 : 0.5, 'lowpass', 60);
    this.tone(90, big ? 0.6 : 0.4, 0.4, 'sine', 30);
  }

  brick(): void {
    if (!this.throttle('brick', 35)) return;
    this.noiseBurst(0.12, 1400, 1.5, 0.25, 'bandpass', 500);
  }

  steel(): void {
    if (!this.throttle('steel', 35)) return;
    this.tone(900, 0.12, 0.12, 'square', 600);
  }

  pickup(): void {
    [523, 659, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.12, 0.15, 'square', undefined, i * 0.06),
    );
  }

  click(): void {
    if (!this.throttle('click', 40)) return;
    this.tone(660, 0.05, 0.08, 'square');
  }

  jingle(win: boolean): void {
    const notes = win ? [523, 659, 784, 1046, 784, 1046] : [392, 349, 311, 262];
    notes.forEach((f, i) => this.tone(f, 0.22, 0.16, 'square', undefined, i * 0.14));
  }

  handleEvents(events: readonly GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'shot':
          this.shot(e.team === 'enemy');
          break;
        case 'hit':
          this.hit(e.penetrated);
          break;
        case 'blocked':
          this.hit(false);
          break;
        case 'tankDestroyed':
          this.explosion(e.team === 'player');
          break;
        case 'baseDestroyed':
          this.explosion(true);
          break;
        case 'terrain':
          if (e.material === 'brick') this.brick();
          else this.steel();
          break;
        case 'shellClash':
          this.steel();
          break;
        case 'bonusPickup':
        case 'consumable':
          this.pickup();
          break;
        case 'bonusSpawn':
          this.tone(880, 0.2, 0.1, 'sine', 1320);
          break;
        case 'shellSwitch':
          this.click();
          break;
        case 'victory':
          this.jingle(true);
          break;
        case 'defeat':
          this.jingle(false);
          break;
        default:
          break;
      }
    }
  }

  // ---------- Музыка ----------

  setMusic(mode: 'off' | 'menu' | 'battle'): void {
    if (mode === this.musicMode) return;
    this.musicMode = mode;
    this.stopMusic();
    if (mode !== 'off') this.startMusic();
  }

  private startMusic(): void {
    if (!this.ctx || this.musicTimer) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 50);
  }

  private stopMusic(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private note(freq: number, t: number, dur: number, vol: number, type: OscillatorType): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || this.musicVolume <= 0) return;
    const battle = this.musicMode === 'battle';
    const stepDur = battle ? 0.13 : 0.18;
    // Аккорды (полутоны от A2): Am - F - C - G / Dm - Am - E - Am.
    const prog = battle ? [0, 8, 3, 10, 5, 0, 7, 0] : [0, 8, 3, 10];
    const chordTones = [0, 3, 7, 12, 7, 3, 7, 12];
    const base = 110;
    while (this.nextNoteTime < ctx.currentTime + 0.2) {
      const bar = Math.floor(this.step / 16) % prog.length;
      const root = prog[bar] ?? 0;
      const s = this.step % 16;
      const t = this.nextNoteTime;
      const minor = root === 0 || root === 5 ? 3 : 4;
      if (s % 4 === 0) this.note((base * 2 ** (root / 12)) / 2, t, stepDur * 3.5, 0.5, 'triangle');
      const ct = chordTones[s % 8] ?? 0;
      const interval = ct === 3 ? minor : ct;
      if (battle || s % 2 === 0)
        this.note(base * 2 * 2 ** ((root + interval) / 12), t, stepDur * 0.9, 0.12, 'square');
      if (battle && s % 4 === 2) {
        // Простой «хай-хэт» из шума.
        if (this.noise) {
          const src = ctx.createBufferSource();
          src.buffer = this.noise;
          const f = ctx.createBiquadFilter();
          f.type = 'highpass';
          f.frequency.value = 7000;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.08, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          src.connect(f).connect(g).connect(this.musicGain!);
          src.start(t);
          src.stop(t + 0.06);
        }
      }
      this.nextNoteTime += stepDur;
      this.step++;
    }
  }
}

export const audio = new AudioEngine();
