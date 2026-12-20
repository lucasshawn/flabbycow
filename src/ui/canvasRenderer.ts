import type { EngineSnapshot } from '../engine/CorralEngine';
import type { CorralBounds, CowEntity } from '../engine/types';

/** Loaded sprite images used by the Canvas 2D corral renderer and UI. */
export interface SpriteAtlas {
  cowStandard: HTMLImageElement | null;
  pastureBg: HTMLImageElement | null;
  fenceTile: HTMLImageElement | null;
  milkBottle: HTMLImageElement | null;
  barnChest: HTMLImageElement | null;
}

/** Transient particle rendered on tap (milk droplet or floating score text). */
export interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  text?: string;
  color: string;
  kind?: 'droplet' | 'text' | 'lasso';
  radius?: number;
}

const SPRITE_PATHS: Record<keyof SpriteAtlas, string> = {
  cowStandard: '/sprites/cow-standard.png',
  pastureBg: '/sprites/pasture-bg.png',
  fenceTile: '/sprites/fence-tile.png',
  milkBottle: '/sprites/milk-bottle.png',
  barnChest: '/sprites/barn-chest.png',
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Loads all sprite PNGs from `/sprites/*.png`, falling back to `null` if any fail. */
export async function loadSprites(): Promise<SpriteAtlas> {
  const [cowStandard, pastureBg, fenceTile, milkBottle, barnChest] = await Promise.all([
    loadImage(SPRITE_PATHS.cowStandard),
    loadImage(SPRITE_PATHS.pastureBg),
    loadImage(SPRITE_PATHS.fenceTile),
    loadImage(SPRITE_PATHS.milkBottle),
    loadImage(SPRITE_PATHS.barnChest),
  ]);

  return {
    cowStandard,
    pastureBg,
    fenceTile,
    milkBottle,
    barnChest,
  };
}

function drawPastureBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pastureBg: HTMLImageElement | null
): void {
  if (pastureBg) {
    const tileW = pastureBg.naturalWidth || pastureBg.width || 64;
    const tileH = pastureBg.naturalHeight || pastureBg.height || 64;
    for (let y = 0; y < height; y += tileH) {
      for (let x = 0; x < width; x += tileW) {
        ctx.drawImage(pastureBg, x, y, tileW, tileH);
      }
    }
    return;
  }

  ctx.fillStyle = '#438034';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#569944';
  for (let y = 16; y < height; y += 48) {
    for (let x = 16; x < width; x += 48) {
      ctx.fillRect(x, y, 4, 3);
      ctx.fillRect(x + 6, y - 2, 3, 4);
    }
  }
}

function drawWoodenRails(ctx: CanvasRenderingContext2D, bounds: CorralBounds): void {
  const { xMin, xMax, yMin, yMax } = bounds;
  const railThickness = 6;

  ctx.save();
  ctx.fillStyle = '#8b5a2b';
  ctx.strokeStyle = '#5a3616';
  ctx.lineWidth = 2;

  // Top and bottom rails
  ctx.fillRect(xMin, yMin - railThickness / 2, xMax - xMin, railThickness);
  ctx.strokeRect(xMin, yMin - railThickness / 2, xMax - xMin, railThickness);
  ctx.fillRect(xMin, yMax - railThickness / 2, xMax - xMin, railThickness);
  ctx.strokeRect(xMin, yMax - railThickness / 2, xMax - xMin, railThickness);

  // Left and right rails
  ctx.fillRect(xMin - railThickness / 2, yMin, railThickness, yMax - yMin);
  ctx.strokeRect(xMin - railThickness / 2, yMin, railThickness, yMax - yMin);
  ctx.fillRect(xMax - railThickness / 2, yMin, railThickness, yMax - yMin);
  ctx.strokeRect(xMax - railThickness / 2, yMin, railThickness, yMax - yMin);
  ctx.restore();
}

function drawFencePost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fenceTile: HTMLImageElement | null
): void {
  const postSize = 24;
  if (fenceTile) {
    ctx.drawImage(fenceTile, x - postSize / 2, y - postSize / 2, postSize, postSize);
    return;
  }

  ctx.save();
  ctx.fillStyle = '#a06935';
  ctx.strokeStyle = '#4e2e11';
  ctx.lineWidth = 2;
  ctx.fillRect(x - 6, y - 8, 12, 16);
  ctx.strokeRect(x - 6, y - 8, 12, 16);
  ctx.fillStyle = '#c4894d';
  ctx.fillRect(x - 4, y - 6, 8, 4);
  ctx.restore();
}

function drawCorralFence(
  ctx: CanvasRenderingContext2D,
  bounds: CorralBounds,
  fenceTile: HTMLImageElement | null
): void {
  drawWoodenRails(ctx, bounds);

  const { xMin, xMax, yMin, yMax } = bounds;
  const spacing = 48;

  for (let x = xMin; x <= xMax; x += spacing) {
    drawFencePost(ctx, x, yMin, fenceTile);
    drawFencePost(ctx, x, yMax, fenceTile);
  }

  // Ensure right corners are always posted cleanly
  drawFencePost(ctx, xMax, yMin, fenceTile);
  drawFencePost(ctx, xMax, yMax, fenceTile);

  for (let y = yMin + spacing; y < yMax; y += spacing) {
    drawFencePost(ctx, xMin, y, fenceTile);
    drawFencePost(ctx, xMax, y, fenceTile);
  }
}

function drawFallbackCow(ctx: CanvasRenderingContext2D, size: number): void {
  const half = size / 2;

  ctx.fillStyle = '#fffdf7';
  ctx.strokeStyle = '#2d241e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, half * 0.85, half * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Holstein spot
  ctx.fillStyle = '#24201e';
  ctx.beginPath();
  ctx.arc(-half * 0.25, -half * 0.1, half * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Pink snout on right side (+X when facing=1)
  ctx.fillStyle = '#f49ac1';
  ctx.beginPath();
  ctx.ellipse(half * 0.58, half * 0.08, half * 0.24, half * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCowLegs(
  ctx: CanvasRenderingContext2D,
  spriteSize: number,
  stridePhase: number
): void {
  // Torso center in cow-standard.png is around x = -0.12 * spriteSize, belly bottom around y = +0.20 * spriteSize
  const swingA = Math.sin(stridePhase) * 0.28;
  const swingB = Math.sin(stridePhase + Math.PI) * 0.28;
  const legW = Math.max(3, spriteSize * 0.1);
  const legH = Math.max(5, spriteSize * 0.22);
  const hipY = spriteSize * 0.13;

  const drawSingleLeg = (hipX: number, angle: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(angle);
    if (isBack) {
      ctx.fillStyle = '#c8bfb2';
      ctx.fillRect(-legW / 2, 0, legW, legH * 0.62);
      ctx.fillStyle = '#2d2420';
      ctx.fillRect(-legW / 2, legH * 0.62, legW, legH * 0.36);
    } else {
      ctx.fillStyle = '#fffbf2';
      ctx.fillRect(-legW / 2, 0, legW, legH * 0.64);
      ctx.fillStyle = '#3a302b';
      ctx.fillRect(-legW / 2, legH * 0.64, legW, legH * 0.36);
    }
    ctx.restore();
  };

  // Back pair (hind + front-far)
  drawSingleLeg(-spriteSize * 0.24, swingB * 0.85, true);
  drawSingleLeg(-spriteSize * 0.01, swingA * 0.85, true);

  // Front pair (hind-near + front-near)
  drawSingleLeg(-spriteSize * 0.20, swingA, false);
  drawSingleLeg(spriteSize * 0.03, swingB, false);
}

function drawCow(
  ctx: CanvasRenderingContext2D,
  cow: CowEntity,
  index: number,
  cowSprite: HTMLImageElement | null,
  timeMs: number
): void {
  const speedFactor = Math.max(0.8, cow.baseSpeed / 70);
  const stridePhase = timeMs * 0.016 * speedFactor + index * 1.7;
  const bobY = Math.abs(Math.sin(stridePhase)) * -2.6;
  const tilt = Math.sin(stridePhase) * 0.06;
  const spriteSize = cow.radius * 2.15;

  // Soft ground shadow oval
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(
    cow.x,
    cow.y + cow.radius * 0.68,
    cow.radius * 0.85,
    cow.radius * 0.34,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Animated trotting legs + cow sprite flipped horizontally by cow.facing
  ctx.save();
  ctx.translate(cow.x, cow.y + bobY);
  ctx.scale(cow.facing, 1);
  ctx.rotate(tilt);
  drawCowLegs(ctx, spriteSize, stridePhase);
  if (cowSprite) {
    ctx.drawImage(cowSprite, -spriteSize / 2, -spriteSize / 2, spriteSize, spriteSize);
  } else {
    drawFallbackCow(ctx, spriteSize);
  }
  ctx.restore();

  if ((cow.scaredTimer ?? 0) > 0) {
    ctx.save();
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeText('!', cow.x, cow.y - cow.radius * 1.35);
    ctx.fillText('!', cow.x, cow.y - cow.radius * 1.35);
    ctx.restore();
  }
}

function drawLassoRope(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number
): void {
  ctx.save();

  // Dark rope shadow/core
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#6b4423';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Braided hemp rope strands (dashed light/tan twist)
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#f3d28c';
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash([4, 3]);
  }
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash([]);
  }

  // Sliding honda knot at bottom-right of loop
  const kx = x + radius * 0.72;
  const ky = y + radius * 0.72;
  ctx.fillStyle = '#8c5828';
  ctx.beginPath();
  ctx.arc(kx, ky, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Loose wavy S-curve rope tail (not a stiff handle)
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#c8964e';
  ctx.beginPath();
  ctx.moveTo(kx, ky);
  ctx.bezierCurveTo(
    kx + radius * 0.7,
    ky - radius * 0.1,
    kx + radius * 0.4,
    ky + radius * 0.9,
    kx + radius * 1.15,
    ky + radius * 0.85
  );
  ctx.stroke();

  ctx.restore();
}

function drawMilkDroplet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  scale: number,
  color: string
): void {
  const r = 3.2 + 2.4 * scale;
  const angle = Math.atan2(vy, vx) - Math.PI / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5);
  ctx.quadraticCurveTo(r * 1.1, 0, 0, r);
  ctx.quadraticCurveTo(-r * 1.1, 0, 0, -r * 1.5);
  ctx.closePath();
  ctx.fill();

  // Crisp outline + milk highlight
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.25, r * 0.15, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: readonly PopParticle[]): void {
  for (const particle of particles) {
    if (particle.life <= 0) {
      continue;
    }

    const alpha = particle.maxLife > 0 ? Math.max(0, Math.min(1, particle.life / particle.maxLife)) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;

    if (particle.kind === 'lasso') {
      drawLassoRope(ctx, particle.x, particle.y, particle.radius ?? 22);
    } else if (particle.text) {
      ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.85)';
      ctx.strokeText(particle.text, particle.x, particle.y);
      ctx.fillStyle = particle.color;
      ctx.fillText(particle.text, particle.x, particle.y);
    } else {
      drawMilkDroplet(ctx, particle.x, particle.y, particle.vx, particle.vy, alpha, particle.color);
    }

    ctx.restore();
  }
}

function drawTimeoutPourOut(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeMs: number
): void {
  const waveOffset = Math.sin(timeMs * 0.004) * 4;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 252, 245, 0.22)';
  ctx.fillRect(0, height * 0.72 + waveOffset, width, height * 0.28 - waveOffset);
  ctx.restore();
}

/**
 * Renders the full corral scene: tiled pixel-art pasture, wooden corral fence,
 * ground shadows, bobbing/flipped cow sprites, tap pop particles, and timeout pour-out.
 */
export function renderCorral(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bounds: CorralBounds,
  snapshot: EngineSnapshot,
  particles: readonly PopParticle[],
  sprites: SpriteAtlas,
  timeMs = 0
): void {
  ctx.imageSmoothingEnabled = false;

  drawPastureBackground(ctx, width, height, sprites.pastureBg);
  drawCorralFence(ctx, bounds, sprites.fenceTile);

  for (let i = 0; i < snapshot.cows.length; i++) {
    drawCow(ctx, snapshot.cows[i], i, sprites.cowStandard, timeMs);
  }

  drawParticles(ctx, particles);

  if (snapshot.status === 'timeout') {
    drawTimeoutPourOut(ctx, width, height, timeMs);
  }
}
