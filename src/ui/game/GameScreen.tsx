import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DEFAULT_KEYS_COOP, GamepadSource, KeyboardSource, PlayerInput } from '../../engine/input';
import { FixedLoop } from '../../engine/loop';
import { fitField } from '../../engine/scaling';
import type { Battle } from '../../game/battle';
import { FIELD_SIZE } from '../../game/constants';
import type { GameEvent } from '../../game/entities';
import { t } from '../../i18n';
import type { Settings } from '../../meta/settings';
import { touchEnabled } from '../../meta/settings';
import { BattleRenderer } from '../../render/renderer';
import { useLang } from '../useLang';
import { PlayerPanel, StatusPanel, hudSnapshot, type HudState } from './Hud';
import { computeLayout, type GameLayout, type Rect } from './layout';
import { FireButton, Joystick } from './TouchControls';

export interface GameScreenProps {
  title: string;
  makeBattle: () => Battle;
  settings: Settings;
  coop: boolean;
  tutorial?: boolean;
  onEvents?: (events: readonly GameEvent[]) => void;
  onFinish: (battle: Battle) => void;
  onQuit: () => void;
  onTutorialDone?: () => void;
}

const END_DELAY = 1.8;

function rectStyle(r: Rect) {
  return { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` };
}

async function requestWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    if ('wakeLock' in navigator) return await navigator.wakeLock.request('screen');
  } catch {
    // Не поддерживается или запрещено - не страшно.
  }
  return null;
}

export function GameScreen(props: GameScreenProps) {
  const lang = useLang();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [battle, setBattle] = useState(() => props.makeBattle());
  const [paused, setPaused] = useState(false);
  const [layout, setLayout] = useState<GameLayout | null>(null);
  const [hud, setHud] = useState<HudState>(() => hudSnapshot(battle));
  const [fps, setFps] = useState(0);
  const [tutorial, setTutorial] = useState(!!props.tutorial);
  const [rotateHint, setRotateHint] = useState(
    () => window.matchMedia('(orientation: portrait) and (pointer: coarse)').matches,
  );
  useEffect(() => {
    if (!rotateHint) return;
    const id = setTimeout(() => setRotateHint(false), 4000);
    return () => clearTimeout(id);
  }, [rotateHint]);
  const touch = touchEnabled(props.settings);
  const inputs = useMemo(() => battle.players.map(() => new PlayerInput()), [battle]);
  const pausedRef = useRef(false);
  pausedRef.current = paused || tutorial;
  const propsRef = useRef(props);
  propsRef.current = props;

  // Раскладка.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => setLayout(computeLayout(root.clientWidth, root.clientHeight, touch));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(root);
    return () => ro.disconnect();
  }, [touch]);

  // Игровой цикл.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const labels = {
      noPen: t('hud.noPen'),
      bonus: (k: string) => t(`bonus.${k}` as 'bonus.shield'),
      consumable: (k: string) => t(`cons.${k}` as 'cons.repair'),
    };
    const renderer = new BattleRenderer(canvas, labels);
    renderer.effects.shakeEnabled = props.settings.shake;
    const togglePause = () => setPaused((p) => !p);
    const keymaps = props.coop ? DEFAULT_KEYS_COOP : [props.settings.keys];
    const keyboard = new KeyboardSource(inputs, keymaps, togglePause);
    const detach = keyboard.attach();
    const gamepads = new GamepadSource(inputs, togglePause);
    let endTimer = 0;
    let finished = false;
    let hudTimer = 0;
    let fpsFrames = 0;
    let fpsTime = 0;

    const loop = new FixedLoop(
      () => {
        battle.step(inputs.map((i) => i.command()));
      },
      (alpha, dt) => {
        gamepads.poll();
        loop.paused = pausedRef.current;
        const events = battle.drainEvents();
        if (events.length > 0) propsRef.current.onEvents?.(events);
        // Размер буфера по текущему размеру canvas.
        const rect = canvas.getBoundingClientRect();
        const fit = fitField(FIELD_SIZE, FIELD_SIZE, {
          width: rect.width,
          height: rect.height,
          devicePixelRatio: window.devicePixelRatio || 1,
        });
        renderer.resize(fit.pixelWidth, fit.pixelHeight);
        renderer.render(battle, alpha, pausedRef.current ? 0 : dt, events);
        hudTimer += dt;
        if (hudTimer > 0.05) {
          hudTimer = 0;
          setHud(hudSnapshot(battle));
        }
        fpsFrames++;
        fpsTime += dt;
        if (fpsTime >= 0.5) {
          setFps(Math.round(fpsFrames / fpsTime));
          fpsFrames = 0;
          fpsTime = 0;
        }
        if (battle.outcome && !finished) {
          endTimer += dt;
          if (endTimer >= END_DELAY) {
            finished = true;
            propsRef.current.onFinish(battle);
          }
        }
      },
    );
    loop.start();

    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    let wake: WakeLockSentinel | null = null;
    void requestWakeLock().then((w) => (wake = w));
    const onVisibleAgain = () => {
      if (!document.hidden && !wake) void requestWakeLock().then((w) => (wake = w));
    };
    document.addEventListener('visibilitychange', onVisibleAgain);

    return () => {
      loop.stop();
      detach();
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('visibilitychange', onVisibleAgain);
      void wake?.release().catch(() => undefined);
      inputs.forEach((i) => i.releaseAll());
    };
  }, [battle, inputs]);

  // Хук для e2e-проверок в режиме разработки.
  if (import.meta.env.DEV) (window as unknown as { __battle?: Battle }).__battle = battle;

  const restart = () => {
    setPaused(false);
    setBattle(props.makeBattle());
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const p1 = inputs[0] as PlayerInput;
  const players = hud.players.map((p, i) => (
    <PlayerPanel
      key={i}
      hud={p}
      index={i}
      input={inputs[i] as PlayerInput}
      compact={layout?.orientation === 'portrait'}
      showLabel={props.coop}
    />
  ));
  const status = (compact: boolean) => (
    <StatusPanel hud={hud} title={props.title} onPause={() => setPaused(true)} compact={compact} />
  );
  const size = props.settings.touchSize;
  const opacity = props.settings.touchOpacity;

  return (
    <div ref={rootRef} class="game" data-lang={lang}>
      <div class="game__field" style={layout ? rectStyle(layout.field) : { display: 'none' }}>
        <canvas ref={canvasRef} class="game__canvas" />
      </div>
      {layout && (
        <>
          {layout.orientation === 'landscape' ? (
            <>
              <div class="game__panel game__panel--left" style={rectStyle(layout.left!)}>
                {status(false)}
                {touch && (
                  <div class="game__touch-left">
                    <Joystick input={p1} size={size} opacity={opacity} />
                  </div>
                )}
              </div>
              <div class="game__panel game__panel--right" style={rectStyle(layout.right!)}>
                <div class="game__players">{players}</div>
                {touch && (
                  <div class="game__touch-right">
                    <FireButton input={p1} size={size} opacity={opacity} />
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div class="game__panel game__panel--top" style={rectStyle(layout.top!)}>
                {status(true)}
              </div>
              <div
                class={
                  touch
                    ? 'game__panel game__panel--bottom game__panel--touch'
                    : 'game__panel game__panel--bottom'
                }
                style={rectStyle(layout.bottom!)}
              >
                <div class="game__players">{players}</div>
                {touch && (
                  <div class="game__touch-row">
                    <div class="game__touch-left">
                      <Joystick input={p1} size={size} opacity={opacity} />
                    </div>
                    <div class="game__touch-right">
                      <FireButton input={p1} size={size} opacity={opacity} />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
      {props.settings.showFps && <div class="game__fps">{fps} FPS</div>}
      {rotateHint && !tutorial && (
        <div class="rotate-hint" onClick={() => setRotateHint(false)}>
          ⟳ {t('rotate.hint')}
        </div>
      )}
      {tutorial && (
        <div class="overlay">
          <div class="dialog">
            <h2>{props.title}</h2>
            <ul class="tutorial-list">
              <li>{t('tutorial.move')}</li>
              <li>{t('tutorial.fire')}</li>
              <li>{t('tutorial.base')}</li>
              <li>{t('tutorial.armor')}</li>
              <li>{t('tutorial.shells')}</li>
            </ul>
            <button
              type="button"
              class="btn"
              onClick={() => {
                setTutorial(false);
                props.onTutorialDone?.();
              }}
            >
              {t('tutorial.ok')}
            </button>
          </div>
        </div>
      )}
      {paused && !tutorial && (
        <div class="overlay">
          <div class="dialog">
            <h2>{t('pause.title')}</h2>
            <div class="dialog__buttons">
              <button type="button" class="btn" onClick={() => setPaused(false)}>
                {t('pause.resume')}
              </button>
              <button type="button" class="btn btn--secondary" onClick={restart}>
                {t('pause.restart')}
              </button>
              {document.fullscreenEnabled && (
                <button type="button" class="btn btn--secondary" onClick={toggleFullscreen}>
                  {t('menu.fullscreen')}
                </button>
              )}
              <button type="button" class="btn btn--danger" onClick={props.onQuit}>
                {t('pause.quit')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
