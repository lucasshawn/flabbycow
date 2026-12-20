// src/engine/physics.test.ts
import { describe, it, expect } from 'vitest';
import { spawnNonOverlappingCows, stepCows, findTappedCow } from './physics';
import type { CorralBounds, CowEntity } from './types';

const BOUNDS: CorralBounds = { xMin: 20, xMax: 370, yMin: 20, yMax: 520 };

function assertNoOverlaps(cows: CowEntity[]) {
  for (let i = 0; i < cows.length; i++) {
    for (let j = i + 1; j < cows.length; j++) {
      const dx = cows[i].x - cows[j].x;
      const dy = cows[i].y - cows[j].y;
      const dist = Math.hypot(dx, dy);
      expect(dist).toBeGreaterThanOrEqual(cows[i].radius + cows[j].radius - 0.01);
    }
  }
}

describe('corral physics', () => {
  it('spawns 45 cows inside bounds without overlapping', () => {
    const cows = spawnNonOverlappingCows(
      [{ cowTypeId: 'standard', count: 45, speed: 120, radius: 22 }],
      BOUNDS
    );
    expect(cows).toHaveLength(45);
    assertNoOverlaps(cows);
    for (const c of cows) {
      expect(c.x).toBeGreaterThanOrEqual(BOUNDS.xMin + c.radius);
      expect(c.x).toBeLessThanOrEqual(BOUNDS.xMax - c.radius);
      expect(c.y).toBeGreaterThanOrEqual(BOUNDS.yMin + c.radius);
      expect(c.y).toBeLessThanOrEqual(BOUNDS.yMax - c.radius);
    }
  });

  it('keeps cows non-overlapping and inside fence after 300 simulation ticks', () => {
    const cows = spawnNonOverlappingCows(
      [{ cowTypeId: 'standard', count: 35, speed: 140, radius: 22 }],
      BOUNDS
    );
    for (let step = 0; step < 300; step++) {
      stepCows(cows, BOUNDS, 1 / 60, 0.8, 1);
    }
    assertNoOverlaps(cows);
    for (const c of cows) {
      expect(c.x).toBeGreaterThanOrEqual(BOUNDS.xMin + c.radius - 0.01);
      expect(c.x).toBeLessThanOrEqual(BOUNDS.xMax - c.radius + 0.01);
      expect(c.y).toBeGreaterThanOrEqual(BOUNDS.yMin + c.radius - 0.01);
      expect(c.y).toBeLessThanOrEqual(BOUNDS.yMax - c.radius + 0.01);
    }
  });

  it('finds tapped cow using Wide Lasso tapRadiusBonus', () => {
    const cows = spawnNonOverlappingCows(
      [{ cowTypeId: 'standard', count: 1, speed: 0, radius: 22 }],
      BOUNDS
    );
    const target = cows[0];
    // Tap 26px away: misses with 1x bonus, hits with 1.3x tapRadiusBonus (22 * 1.3 = 28.6)
    expect(findTappedCow(cows, { x: target.x + 26, y: target.y }, 1)).toBeNull();
    expect(findTappedCow(cows, { x: target.x + 26, y: target.y }, 1.3)?.id).toBe(target.id);
  });

  it('selects top-most cow (last in array) when multiple cows are within tap radius', () => {
    const cows: CowEntity[] = [
      {
        id: 'cow-1',
        cowTypeId: 'standard',
        x: 100,
        y: 100,
        vx: 0,
        vy: 0,
        radius: 22,
        baseSpeed: 0,
        facing: 1,
        jukeCooldown: 1,
      },
      {
        id: 'cow-2',
        cowTypeId: 'standard',
        x: 145,
        y: 100,
        vx: 0,
        vy: 0,
        radius: 22,
        baseSpeed: 0,
        facing: 1,
        jukeCooldown: 1,
      },
    ];
    // Midpoint (122.5, 100) is 22.5px from both; with 1.2x bonus (26.4px), both are in range
    const tapped = findTappedCow(cows, { x: 122.5, y: 100 }, 1.2);
    expect(tapped?.id).toBe('cow-2');
  });

  it('reflects cows off walls and separates colliding cows elastically', () => {
    const cows: CowEntity[] = [
      {
        id: 'cow-a',
        cowTypeId: 'standard',
        x: 100,
        y: 200,
        vx: 100,
        vy: 0,
        radius: 22,
        baseSpeed: 100,
        facing: 1,
        jukeCooldown: 10,
      },
      {
        id: 'cow-b',
        cowTypeId: 'standard',
        x: 140,
        y: 200,
        vx: -100,
        vy: 0,
        radius: 22,
        baseSpeed: 100,
        facing: -1,
        jukeCooldown: 10,
      },
    ];
    stepCows(cows, BOUNDS, 1 / 60, 0, 1);
    assertNoOverlaps(cows);
    expect(cows[0].vx).toBeLessThan(0);
    expect(cows[1].vx).toBeGreaterThan(0);
  });
});
