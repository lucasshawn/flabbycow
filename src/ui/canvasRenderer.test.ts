import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  loadSprites,
  renderCorral,
  type PopParticle,
  type SpriteAtlas,
} from './canvasRenderer';
import type { EngineSnapshot } from '../engine/CorralEngine';
import type { CorralBounds } from '../engine/types';

function createMockContext() {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const record =
    (method: string) =>
    (...args: unknown[]) => {
      calls.push({ method, args });
    };

  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: vi.fn(record('save')),
    restore: vi.fn(record('restore')),
    translate: vi.fn(record('translate')),
    scale: vi.fn(record('scale')),
    rotate: vi.fn(record('rotate')),
    drawImage: vi.fn(record('drawImage')),
    fillRect: vi.fn(record('fillRect')),
    strokeRect: vi.fn(record('strokeRect')),
    beginPath: vi.fn(record('beginPath')),
    closePath: vi.fn(record('closePath')),
    ellipse: vi.fn(record('ellipse')),
    arc: vi.fn(record('arc')),
    quadraticCurveTo: vi.fn(record('quadraticCurveTo')),
    fill: vi.fn(record('fill')),
    stroke: vi.fn(record('stroke')),
    fillText: vi.fn(record('fillText')),
    strokeText: vi.fn(record('strokeText')),
    moveTo: vi.fn(record('moveTo')),
    lineTo: vi.fn(record('lineTo')),
    calls,
  };

  return ctx as unknown as CanvasRenderingContext2D & {
    calls: Array<{ method: string; args: unknown[] }>;
    save: ReturnType<typeof vi.fn>;
    restore: ReturnType<typeof vi.fn>;
    translate: ReturnType<typeof vi.fn>;
    scale: ReturnType<typeof vi.fn>;
    drawImage: ReturnType<typeof vi.fn>;
    fillRect: ReturnType<typeof vi.fn>;
    ellipse: ReturnType<typeof vi.fn>;
    arc: ReturnType<typeof vi.fn>;
    fillText: ReturnType<typeof vi.fn>;
  };
}

function createFakeImage(width = 32, height = 32): HTMLImageElement {
  return {
    width,
    height,
    naturalWidth: width,
    naturalHeight: height,
  } as unknown as HTMLImageElement;
}

const BOUNDS: CorralBounds = { xMin: 20, xMax: 370, yMin: 20, yMax: 480 };

const BASE_SNAPSHOT: EngineSnapshot = {
  status: 'playing',
  stageId: 1,
  timeRemaining: 12.5,
  durationSec: 20,
  cows: [
    {
      id: 'cow-1',
      cowTypeId: 'standard',
      x: 120,
      y: 200,
      vx: 80,
      vy: 0,
      radius: 22,
      baseSpeed: 80,
      facing: 1,
      jukeCooldown: 0,
    },
    {
      id: 'cow-2',
      cowTypeId: 'standard',
      x: 260,
      y: 310,
      vx: -90,
      vy: 20,
      radius: 20,
      baseSpeed: 90,
      facing: -1,
      jukeCooldown: 0,
    },
  ],
  cowsClicked: 3,
  cowsRemaining: 2,
  speedMultiplier: 1,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadSprites', () => {
  it('returns null sprites gracefully when Image is unavailable', async () => {
    vi.stubGlobal('Image', undefined);

    const atlas = await loadSprites();

    expect(atlas).toEqual({
      cowStandard: null,
      pastureBg: null,
      fenceTile: null,
      milkBottle: null,
      barnChest: null,
    });
  });

  it('loads all 5 sprite paths and falls back to null for failed images', async () => {
    const requestedSrcs: string[] = [];

    class MockImage {
      src = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      width = 32;
      height = 32;

      constructor() {
        queueMicrotask(() => {
          requestedSrcs.push(this.src);
          if (this.src.includes('barn-chest.png')) {
            this.onerror?.();
          } else {
            this.onload?.();
          }
        });
      }
    }

    vi.stubGlobal('Image', MockImage);

    const atlas = await loadSprites();

    expect(requestedSrcs).toEqual([
      '/sprites/cow-standard.png',
      '/sprites/pasture-bg.png',
      '/sprites/fence-tile.png',
      '/sprites/milk-bottle.png',
      '/sprites/barn-chest.png',
    ]);
    expect(atlas.cowStandard).not.toBeNull();
    expect(atlas.pastureBg).not.toBeNull();
    expect(atlas.fenceTile).not.toBeNull();
    expect(atlas.milkBottle).not.toBeNull();
    expect(atlas.barnChest).toBeNull();
  });
});

describe('renderCorral', () => {
  it('disables imageSmoothingEnabled and tiles pastureBg across the canvas', () => {
    const ctx = createMockContext();
    const pastureBg = createFakeImage(64, 64);
    const sprites: SpriteAtlas = {
      cowStandard: createFakeImage(32, 32),
      pastureBg,
      fenceTile: createFakeImage(32, 32),
      milkBottle: null,
      barnChest: null,
    };

    renderCorral(ctx, 130, 130, BOUNDS, { ...BASE_SNAPSHOT, cows: [] }, [], sprites, 0);

    expect(ctx.imageSmoothingEnabled).toBe(false);
    const bgDraws = ctx.drawImage.mock.calls.filter((call) => call[0] === pastureBg);
    // 130 / 64 = 3 columns x 3 rows = 9 tiles
    expect(bgDraws).toHaveLength(9);
  });

  it('draws cow shadows and sprites sized to radius * 2.15, flipped by facing, with bobbing', () => {
    const ctx = createMockContext();
    const cowStandard = createFakeImage(32, 32);
    const sprites: SpriteAtlas = {
      cowStandard,
      pastureBg: null,
      fenceTile: null,
      milkBottle: null,
      barnChest: null,
    };
    const timeMs = 500;

    renderCorral(ctx, 390, 500, BOUNDS, BASE_SNAPSHOT, [], sprites, timeMs);

    // Ground shadows for 2 cows
    expect(ctx.ellipse).toHaveBeenCalledTimes(2);

    // Both cows scaled by facing (1 and -1)
    expect(ctx.scale).toHaveBeenCalledWith(1, 1);
    expect(ctx.scale).toHaveBeenCalledWith(-1, 1);

    // Check trotting bobbing translations and leg animation calls
    const speedFactor0 = Math.max(0.8, 80 / 70);
    const speedFactor1 = Math.max(0.8, 90 / 70);
    const cow0Bob = Math.abs(Math.sin(timeMs * 0.016 * speedFactor0)) * -2.6;
    const cow1Bob = Math.abs(Math.sin(timeMs * 0.016 * speedFactor1 + 1.7)) * -2.6;
    expect(ctx.translate).toHaveBeenCalledWith(120, 200 + cow0Bob);
    expect(ctx.translate).toHaveBeenCalledWith(260, 310 + cow1Bob);
    expect(ctx.rotate).toHaveBeenCalledTimes(10);

    // Cow sprite draw sizes = radius * 2.15
    const cowDraws = ctx.drawImage.mock.calls.filter((call) => call[0] === cowStandard);
    expect(cowDraws).toHaveLength(2);
    const size0 = 22 * 2.15;
    const size1 = 20 * 2.15;
    expect(cowDraws[0]).toEqual([cowStandard, -size0 / 2, -size0 / 2, size0, size0]);
    expect(cowDraws[1]).toEqual([cowStandard, -size1 / 2, -size1 / 2, size1, size1]);
  });

  it('draws fence tiles around bounds when fenceTile sprite is provided', () => {
    const ctx = createMockContext();
    const fenceTile = createFakeImage(32, 32);
    const sprites: SpriteAtlas = {
      cowStandard: null,
      pastureBg: null,
      fenceTile,
      milkBottle: null,
      barnChest: null,
    };

    renderCorral(ctx, 390, 500, BOUNDS, { ...BASE_SNAPSHOT, cows: [] }, [], sprites, 0);

    const fenceDraws = ctx.drawImage.mock.calls.filter((call) => call[0] === fenceTile);
    expect(fenceDraws.length).toBeGreaterThanOrEqual(4);
  });

  it('draws droplet particles and floating +1/5 text particles while skipping expired ones', () => {
    const ctx = createMockContext();
    const sprites: SpriteAtlas = {
      cowStandard: null,
      pastureBg: null,
      fenceTile: null,
      milkBottle: null,
      barnChest: null,
    };

    const particles: PopParticle[] = [
      { x: 100, y: 120, vx: 10, vy: -20, life: 0.3, maxLife: 0.6, color: '#ffffff' },
      { x: 105, y: 110, vx: 0, vy: -30, life: 0.5, maxLife: 0.8, text: '+1/5', color: '#fff8dc' },
      { x: 50, y: 50, vx: 0, vy: 0, life: 0, maxLife: 0.5, text: 'expired', color: '#ffffff' },
    ];

    renderCorral(ctx, 390, 500, BOUNDS, { ...BASE_SNAPSHOT, cows: [] }, particles, sprites, 100);

    expect(ctx.arc).toHaveBeenCalledTimes(1);
    expect(ctx.fillText).toHaveBeenCalledTimes(1);
    expect(ctx.fillText).toHaveBeenCalledWith('+1/5', 105, 110);
  });
});
