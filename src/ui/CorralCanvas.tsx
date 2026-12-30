import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CorralEngine, type EngineSnapshot, type EngineStatus } from '../engine/CorralEngine';
import type { PackRegistry } from '../packs/registry';
import type { StageDefinition } from '../packs/types';
import type { UpgradeEffects } from '../state/types';
import { loadSprites, renderCorral, type PopParticle, type SpriteAtlas } from './canvasRenderer';
import { clientPointToLogical, computeCorralLayout, type CorralLayout } from './hudUtils';
import {
  fadeOutBanjoMusic,
  playClearChime,
  playPopSound,
  playTimeoutSound,
  resumeBanjoIfNeeded,
  startBanjoMusic,
  stopBanjoMusic,
} from './soundEffects';

export interface HudSnapshot {
  timeRemaining: number;
  cowsClicked: number;
  cowsRemaining: number;
}

export interface StageFinishPayload {
  status: Extract<EngineStatus, 'cleared' | 'timeout' | 'suddenDeath'>;
  cowsClicked: number;
  cowsRemaining: number;
  timeRemaining: number;
  totalTaps: number;
  elapsedSec: number;
}

export interface CorralCanvasProps {
  registry: PackRegistry;
  stage: StageDefinition;
  effects: UpgradeEffects;
  runKey: number;
  muted: boolean;
  onHudUpdate: (hud: HudSnapshot) => void;
  onStageEnd: (result: StageFinishPayload) => void;
}

const EMPTY_ATLAS: SpriteAtlas = {
  cowStandard: null,
  pastureBg: null,
  fenceTile: null,
  milkBottle: null,
  barnChest: null,
};

function spawnTapParticles(x: number, y: number): PopParticle[] {
  const particles: PopParticle[] = [];

  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.35;
    const speed = 65 + Math.random() * 65;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 45,
      life: 0.48,
      maxLife: 0.48,
      kind: 'droplet',
      color: i % 2 === 0 ? '#ffffff' : '#fef9c3',
    });
  }

  return particles;
}

function stepParticles(particles: PopParticle[], dt: number): PopParticle[] {
  const next: PopParticle[] = [];
  for (const p of particles) {
    const life = p.life - dt;
    if (life <= 0) {
      continue;
    }
    const nextVy = p.text ? p.vy : p.vy + 380 * dt;
    next.push({
      ...p,
      x: p.x + p.vx * dt,
      y: p.y + nextVy * dt,
      vy: nextVy,
      life,
    });
  }
  return next;
}

/**
 * Responsive HTML5 Canvas 2D corral gameplay component.
 * Normalizes simulation to a 390px logical width, scales with DPR,
 * handles multi-touch pointerdown hit-testing, and drives CorralEngine at 60fps.
 */
export function CorralCanvas({
  registry,
  stage,
  effects,
  runKey,
  muted,
  onHudUpdate,
  onStageEnd,
}: CorralCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CorralEngine | null>(null);
  const layoutRef = useRef<CorralLayout>(computeCorralLayout(390, 560));
  const spritesRef = useRef<SpriteAtlas>(EMPTY_ATLAS);
  const particlesRef = useRef<PopParticle[]>([]);
  const finishedRef = useRef(false);
  const pausedRef = useRef(false);
  const countdownLeftRef = useRef(1.5);
  const totalTapsRef = useRef(0);
  const finishTimerRef = useRef<number | null>(null);
  const effectsRef = useRef(effects);
  const mutedRef = useRef(muted);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onStageEndRef = useRef(onStageEnd);

  const [isPaused, setIsPaused] = useState(false);
  const [countdownLabel, setCountdownLabel] = useState<string | null>('3');
  const [showStage1Hint, setShowStage1Hint] = useState(stage.id === 1);

  useEffect(() => {
    effectsRef.current = effects;
  }, [effects]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    onHudUpdateRef.current = onHudUpdate;
  }, [onHudUpdate]);

  useEffect(() => {
    onStageEndRef.current = onStageEnd;
  }, [onStageEnd]);

  const finishStageIfNeeded = (snapshot: EngineSnapshot) => {
    if (
      finishedRef.current ||
      (snapshot.status !== 'cleared' &&
        snapshot.status !== 'timeout' &&
        snapshot.status !== 'suddenDeath')
    ) {
      return;
    }

    finishedRef.current = true;
    fadeOutBanjoMusic(550);
    if (snapshot.status === 'cleared') {
      playClearChime(mutedRef.current);
    } else {
      playTimeoutSound(mutedRef.current);
    }

    const payload: StageFinishPayload = {
      status: snapshot.status,
      cowsClicked: snapshot.cowsClicked,
      cowsRemaining: snapshot.cowsRemaining,
      timeRemaining: snapshot.timeRemaining,
      totalTaps: totalTapsRef.current,
      elapsedSec: Math.max(0.1, snapshot.durationSec - snapshot.timeRemaining),
    };

    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
    }
    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      onStageEndRef.current(payload);
    }, 600);
  };

  useEffect(() => {
    if (finishedRef.current || muted) {
      stopBanjoMusic();
      return;
    }
    startBanjoMusic(muted, 0.18);
  }, [muted]);

  useEffect(() => {
    let active = true;
    void loadSprites().then((atlas) => {
      if (active) {
        spritesRef.current = atlas;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) {
      return;
    }

    const syncCanvasSize = (): CorralLayout => {
      const rect = wrapper.getBoundingClientRect();
      const cssWidth = Math.max(240, rect.width || 390);
      const cssHeight = Math.max(240, rect.height || 560);
      const dpr = window.devicePixelRatio || 1;
      const layout = computeCorralLayout(cssWidth, cssHeight);

      canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      layoutRef.current = layout;
      engineRef.current?.setBounds(layout.bounds);
      return layout;
    };

    const initialLayout = syncCanvasSize();
    const engine = new CorralEngine(registry);
    const activeEffects = effectsRef.current;
    engine.startStage(stage, initialLayout.bounds, {
      extraSeconds: activeEffects.extraSeconds,
      tapRadiusBonus: activeEffects.tapRadiusBonus,
      cowSpeedMultiplier: activeEffects.cowSpeedMultiplier,
    });

    engineRef.current = engine;
    particlesRef.current = [];
    finishedRef.current = false;
    pausedRef.current = false;
    countdownLeftRef.current = 1.5;
    totalTapsRef.current = 0;
    setIsPaused(false);
    setCountdownLabel('3');
    setShowStage1Hint(stage.id === 1);
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    startBanjoMusic(mutedRef.current, 0.18);

    const initialSnap = engine.getSnapshot();
    let lastShownSecond = Math.ceil(initialSnap.timeRemaining);
    let lastClicked = initialSnap.cowsClicked;
    let lastRemaining = initialSnap.cowsRemaining;

    onHudUpdateRef.current({
      timeRemaining: initialSnap.timeRemaining,
      cowsClicked: initialSnap.cowsClicked,
      cowsRemaining: initialSnap.cowsRemaining,
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncCanvasSize();
          })
        : null;
    resizeObserver?.observe(wrapper);

    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastCountdownShown: string | null = '3';

    const pauseOnBackground = () => {
      if (finishedRef.current || pausedRef.current) {
        return;
      }
      pausedRef.current = true;
      setIsPaused(true);
      stopBanjoMusic();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        pauseOnBackground();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', pauseOnBackground);

    const loop = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      if (!pausedRef.current) {
        if (countdownLeftRef.current > 0) {
          countdownLeftRef.current = Math.max(0, countdownLeftRef.current - dt);
          const rem = countdownLeftRef.current;
          const nextLabel =
            rem > 1.05 ? '3' : rem > 0.6 ? '2' : rem > 0.15 ? '1' : rem > 0 ? 'GO!' : null;
          if (nextLabel !== lastCountdownShown) {
            lastCountdownShown = nextLabel;
            setCountdownLabel(nextLabel);
          }
        } else {
          engine.update(dt);
          particlesRef.current = stepParticles(particlesRef.current, dt);
        }
      }

      const snapshot = engine.getSnapshot();
      const currentSecond = Math.ceil(snapshot.timeRemaining);

      if (
        currentSecond !== lastShownSecond ||
        snapshot.cowsClicked !== lastClicked ||
        snapshot.cowsRemaining !== lastRemaining
      ) {
        lastShownSecond = currentSecond;
        lastClicked = snapshot.cowsClicked;
        lastRemaining = snapshot.cowsRemaining;
        onHudUpdateRef.current({
          timeRemaining: snapshot.timeRemaining,
          cowsClicked: snapshot.cowsClicked,
          cowsRemaining: snapshot.cowsRemaining,
        });
      }

      finishStageIfNeeded(snapshot);

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        const layout = layoutRef.current;
        ctx.setTransform(dpr * layout.scale, 0, 0, dpr * layout.scale, 0, 0);
        renderCorral(
          ctx,
          layout.logicalWidth,
          layout.logicalHeight,
          layout.bounds,
          snapshot,
          particlesRef.current,
          spritesRef.current,
          nowMs
        );
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', pauseOnBackground);
      resizeObserver?.disconnect();
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
      engineRef.current = null;
    };
  }, [registry, stage, runKey]);

  const handleResume = () => {
    pausedRef.current = false;
    setIsPaused(false);
    startBanjoMusic(mutedRef.current, 0.18);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas || finishedRef.current || pausedRef.current || countdownLeftRef.current > 0.15) {
      return;
    }

    resumeBanjoIfNeeded(mutedRef.current);
    totalTapsRef.current += 1;

    const rect = canvas.getBoundingClientRect();
    const layout = layoutRef.current;
    const point = clientPointToLogical(
      event.clientX,
      event.clientY,
      rect,
      layout.logicalWidth,
      layout.logicalHeight
    );

    const result = engine.handleTap(point);
    const lassoRadius = 7 + Math.max(0, effectsRef.current.tapRadiusBonus - 1) * 35;
    const nextParticles: PopParticle[] = [
      ...particlesRef.current,
      {
        x: point.x,
        y: point.y,
        vx: 0,
        vy: 0,
        life: 0.28,
        maxLife: 0.28,
        kind: 'lasso',
        radius: lassoRadius,
        color: '#e5b869',
      },
    ];

    if (!result.hit) {
      particlesRef.current = nextParticles;
      return;
    }

    playPopSound(mutedRef.current);
    setShowStage1Hint(false);
    const splashPoints =
      result.collectedPositions && result.collectedPositions.length > 0
        ? result.collectedPositions
        : [result.position ?? point];
    for (const pt of splashPoints) {
      nextParticles.push(...spawnTapParticles(pt.x, pt.y));
    }
    particlesRef.current = nextParticles;

    const snapshot = engine.getSnapshot();
    onHudUpdateRef.current({
      timeRemaining: snapshot.timeRemaining,
      cowsClicked: snapshot.cowsClicked,
      cowsRemaining: snapshot.cowsRemaining,
    });

    finishStageIfNeeded(snapshot);
  };

  return (
    <div ref={wrapperRef} className="corral-wrapper">
      <canvas
        ref={canvasRef}
        className="corral-canvas"
        onPointerDown={handlePointerDown}
        aria-label={`Corral field for Stage ${stage.id}: ${stage.name}`}
      />

      {countdownLabel && !isPaused && (
        <div className="corral-countdown-overlay" aria-live="polite">
          <span className="corral-countdown-text">{countdownLabel}</span>
        </div>
      )}

      {showStage1Hint && !isPaused && (
        <div className="stage1-hint-pill" aria-live="polite">
          Tap cows to milk! Near misses spook the herd!
        </div>
      )}

      {isPaused && (
        <button
          type="button"
          className="corral-pause-overlay"
          onClick={handleResume}
          aria-label="Resume game"
        >
          <span className="corral-pause-title">Paused</span>
          <span className="corral-pause-sub">Tap anywhere to resume</span>
        </button>
      )}
    </div>
  );
}
