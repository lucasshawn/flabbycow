import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { CorralEngine, type EngineStatus } from '../engine/CorralEngine';
import type { PackRegistry } from '../packs/registry';
import type { StageDefinition } from '../packs/types';
import type { UpgradeEffects } from '../state/types';
import { loadSprites, renderCorral, type PopParticle, type SpriteAtlas } from './canvasRenderer';
import { clientPointToLogical, computeCorralLayout, type CorralLayout } from './hudUtils';
import { playClearChime, playPopSound, playTimeoutSound } from './soundEffects';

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
  const particles: PopParticle[] = [
    {
      x,
      y: y - 10,
      vx: 0,
      vy: -42,
      life: 0.65,
      maxLife: 0.65,
      text: '+1/5',
      color: '#fff8dc',
    },
  ];

  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
    const speed = 55 + Math.random() * 55;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35,
      maxLife: 0.35,
      color: i % 2 === 0 ? '#ffffff' : '#fef3c7',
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
    next.push({
      ...p,
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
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
  const mutedRef = useRef(muted);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onStageEndRef = useRef(onStageEnd);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    onHudUpdateRef.current = onHudUpdate;
  }, [onHudUpdate]);

  useEffect(() => {
    onStageEndRef.current = onStageEnd;
  }, [onStageEnd]);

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
      return layout;
    };

    const initialLayout = syncCanvasSize();
    const engine = new CorralEngine(registry);
    engine.startStage(stage, initialLayout.bounds, {
      extraSeconds: effects.extraSeconds,
      tapRadiusBonus: effects.tapRadiusBonus,
      cowSpeedMultiplier: effects.cowSpeedMultiplier,
    });

    engineRef.current = engine;
    particlesRef.current = [];
    finishedRef.current = false;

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

    const loop = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      engine.update(dt);
      particlesRef.current = stepParticles(particlesRef.current, dt);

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

      if (
        !finishedRef.current &&
        (snapshot.status === 'cleared' ||
          snapshot.status === 'timeout' ||
          snapshot.status === 'suddenDeath')
      ) {
        finishedRef.current = true;
        if (snapshot.status === 'cleared') {
          playClearChime(mutedRef.current);
        } else {
          playTimeoutSound(mutedRef.current);
        }
        onStageEndRef.current({
          status: snapshot.status,
          cowsClicked: snapshot.cowsClicked,
          cowsRemaining: snapshot.cowsRemaining,
          timeRemaining: snapshot.timeRemaining,
        });
      }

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
      resizeObserver?.disconnect();
    };
  }, [registry, stage, effects, runKey]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas || finishedRef.current) {
      return;
    }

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
    if (!result.hit) {
      return;
    }

    playPopSound(mutedRef.current);
    const fxPoint = result.position ?? point;
    particlesRef.current = [...particlesRef.current, ...spawnTapParticles(fxPoint.x, fxPoint.y)];

    const snapshot = engine.getSnapshot();
    onHudUpdateRef.current({
      timeRemaining: snapshot.timeRemaining,
      cowsClicked: snapshot.cowsClicked,
      cowsRemaining: snapshot.cowsRemaining,
    });

    if (
      !finishedRef.current &&
      (snapshot.status === 'cleared' ||
        snapshot.status === 'timeout' ||
        snapshot.status === 'suddenDeath')
    ) {
      finishedRef.current = true;
      if (snapshot.status === 'cleared') {
        playClearChime(mutedRef.current);
      } else {
        playTimeoutSound(mutedRef.current);
      }
      onStageEndRef.current({
        status: snapshot.status,
        cowsClicked: snapshot.cowsClicked,
        cowsRemaining: snapshot.cowsRemaining,
        timeRemaining: snapshot.timeRemaining,
      });
    }
  };

  return (
    <div ref={wrapperRef} className="corral-wrapper">
      <canvas
        ref={canvasRef}
        className="corral-canvas"
        onPointerDown={handlePointerDown}
        aria-label={`Corral field for Stage ${stage.id}: ${stage.name}`}
      />
    </div>
  );
}
