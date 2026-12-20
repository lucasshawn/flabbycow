// src/engine/CorralEngine.test.ts
import { describe, it, expect, vi } from 'vitest';
import { CorralEngine } from './CorralEngine';
import type { CorralBounds } from './types';
import { PackRegistry } from '../packs/registry';
import { corePack, standardCow } from '../packs/core';
import type { ContentPack, CowTypeDefinition, StageDefinition } from '../packs/types';

const BOUNDS: CorralBounds = { xMin: 0, xMax: 390, yMin: 0, yMax: 500 };

function createDeterministicRng(seed = 1): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('CorralEngine', () => {
  it('starts in idle state before startStage is called', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);
    const engine = new CorralEngine(registry);

    expect(engine.getSnapshot()).toEqual({
      status: 'idle',
      stageId: null,
      timeRemaining: 0,
      durationSec: 0,
      cows: [],
      cowsClicked: 0,
      cowsRemaining: 0,
      speedMultiplier: 1,
    });
    expect(engine.handleTap({ x: 100, y: 100 })).toEqual({ hit: false });
  });

  it('clears stage when all required cows are tapped before 0s', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);
    const engine = new CorralEngine(registry);
    const stage1 = registry.getStage(1)!;

    engine.startStage(
      stage1,
      BOUNDS,
      {
        extraSeconds: 0,
        tapRadiusBonus: 1,
        cowSpeedMultiplier: 1,
      },
      createDeterministicRng(42)
    );

    const cows = [...engine.getSnapshot().cows];
    expect(cows).toHaveLength(10);
    expect(cows[0].radius).toBe(22);

    for (const cow of cows) {
      const result = engine.handleTap({ x: cow.x, y: cow.y });
      expect(result).toMatchObject({
        hit: true,
        cowId: cow.id,
        cowTypeId: 'standard',
        outcome: 'collect',
        position: { x: cow.x, y: cow.y },
      });
    }

    const snap = engine.getSnapshot();
    expect(snap.status).toBe('cleared');
    expect(snap.stageId).toBe(1);
    expect(snap.cowsClicked).toBe(10);
    expect(snap.cowsRemaining).toBe(0);
    expect(snap.cows).toHaveLength(0);
  });

  it('transitions to timeout when timer reaches 0 with cows remaining', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);
    const engine = new CorralEngine(registry);
    engine.startStage(
      registry.getStage(1)!,
      BOUNDS,
      {
        extraSeconds: 0,
        tapRadiusBonus: 1,
        cowSpeedMultiplier: 1,
      },
      createDeterministicRng(7)
    );

    engine.update(31, createDeterministicRng(7));
    const snap = engine.getSnapshot();
    expect(snap.status).toBe('timeout');
    expect(snap.timeRemaining).toBe(0);
    expect(snap.cowsRemaining).toBe(10);

    // Taps after timeout are ignored
    const cow = snap.cows[0];
    expect(engine.handleTap({ x: cow.x, y: cow.y })).toEqual({ hit: false });
  });

  it('applies EngineModifiers and field speedMultiplier', () => {
    const iceFieldPack: ContentPack = {
      id: 'ice-pack',
      name: 'Ice Pack',
      cowTypes: [standardCow],
      fields: [
        {
          id: 'icy_pasture',
          backgroundSprite: 'ice-bg',
          fenceSprite: 'ice-fence',
          speedMultiplier: 1.5,
        },
      ],
      stages: [
        {
          id: 99,
          name: 'Slippery Field',
          fieldId: 'icy_pasture',
          durationSec: 30,
          spawns: [{ cowTypeId: 'standard', count: 2 }],
          baseSpeed: 60,
          jukeRate: 0,
        },
      ],
    };

    const registry = new PackRegistry();
    registry.registerPack(iceFieldPack);
    const engine = new CorralEngine(registry);

    engine.startStage(
      registry.getStage(99)!,
      BOUNDS,
      {
        extraSeconds: 6,
        tapRadiusBonus: 1.3,
        cowSpeedMultiplier: 0.8,
        cowRadius: 28,
      },
      createDeterministicRng(3)
    );

    const snap = engine.getSnapshot();
    expect(snap.durationSec).toBe(36);
    expect(snap.timeRemaining).toBe(36);
    expect(snap.speedMultiplier).toBeCloseTo(1.2);
    expect(snap.cows[0].radius).toBe(28);

    // Tap 32px away from cow (within 28 * 1.3 = 36.4, outside 28)
    const target = snap.cows[0];
    const result = engine.handleTap({ x: target.x + 32, y: target.y });
    expect(result.hit).toBe(true);
    expect(result.cowId).toBe(target.id);
  });

  it('counts only isRequiredToClear cows in cowsRemaining and handles suddenDeath pack hook', () => {
    const deathCow: CowTypeDefinition = {
      id: 'red_death',
      spriteKey: 'cow-red',
      isRequiredToClear: false,
      onTap: () => 'suddenDeath',
    };

    const hazardPack: ContentPack = {
      id: 'hazard-pack',
      name: 'Hazard Pack',
      cowTypes: [standardCow, deathCow],
      fields: corePack.fields,
      stages: [
        {
          id: 50,
          name: 'Danger Meadow',
          fieldId: 'classic_pasture',
          durationSec: 30,
          spawns: [
            { cowTypeId: 'standard', count: 1 },
            { cowTypeId: 'red_death', count: 1 },
          ],
          baseSpeed: 0,
          jukeRate: 0,
        },
      ],
    };

    const registry = new PackRegistry();
    registry.registerPack(hazardPack);

    // Case 1: Tapping only the required cow clears stage even with non-required cow still present
    const clearEngine = new CorralEngine(registry);
    clearEngine.startStage(
      registry.getStage(50)!,
      BOUNDS,
      { extraSeconds: 0, tapRadiusBonus: 1, cowSpeedMultiplier: 1 },
      createDeterministicRng(11)
    );
    expect(clearEngine.getSnapshot().cows).toHaveLength(2);
    expect(clearEngine.getSnapshot().cowsRemaining).toBe(1);

    const std = clearEngine.getSnapshot().cows.find((c) => c.cowTypeId === 'standard')!;
    clearEngine.handleTap({ x: std.x, y: std.y });
    expect(clearEngine.getSnapshot().status).toBe('cleared');
    expect(clearEngine.getSnapshot().cowsRemaining).toBe(0);

    // Case 2: Tapping the suddenDeath cow immediately triggers suddenDeath
    const deathEngine = new CorralEngine(registry);
    deathEngine.startStage(
      registry.getStage(50)!,
      BOUNDS,
      { extraSeconds: 0, tapRadiusBonus: 1, cowSpeedMultiplier: 1 },
      createDeterministicRng(11)
    );
    const red = deathEngine.getSnapshot().cows.find((c) => c.cowTypeId === 'red_death')!;
    const tapRes = deathEngine.handleTap({ x: red.x, y: red.y });
    expect(tapRes).toMatchObject({
      hit: true,
      cowId: red.id,
      cowTypeId: 'red_death',
      outcome: 'suddenDeath',
      position: { x: red.x, y: red.y },
    });
    expect(deathEngine.getSnapshot().status).toBe('suddenDeath');

    // Further updates or taps do nothing once suddenDeath occurs
    deathEngine.update(5);
    expect(deathEngine.getSnapshot().status).toBe('suddenDeath');
    expect(deathEngine.handleTap({ x: red.x, y: red.y })).toEqual({ hit: false });
  });

  it('executes inputModifier, onTick, and triggerEffect pack hooks', () => {
    let skipNextTap = true;
    const onTickSpy = vi.fn();

    const trickCow: CowTypeDefinition = {
      id: 'trick',
      spriteKey: 'cow-trick',
      isRequiredToClear: false,
      inputModifier: (_ctx, tapPoint) => {
        if (skipNextTap) {
          skipNextTap = false;
          return null;
        }
        return { x: tapPoint.x + 15, y: tapPoint.y };
      },
      onTick: (ctx, cow, dt) => {
        onTickSpy(ctx.timeRemaining, cow.id, dt);
      },
      onTap: () => 'triggerEffect',
    };

    const trickStage: StageDefinition = {
      id: 77,
      name: 'Trick Corral',
      fieldId: 'classic_pasture',
      durationSec: 30,
      spawns: [
        { cowTypeId: 'standard', count: 1 },
        { cowTypeId: 'trick', count: 2 },
      ],
      baseSpeed: 0,
      jukeRate: 0,
    };

    const registry = new PackRegistry();
    registry.registerPack({
      id: 'trick-pack',
      name: 'Trick Pack',
      cowTypes: [standardCow, trickCow],
      fields: corePack.fields,
      stages: [trickStage],
    });

    const engine = new CorralEngine(registry);
    engine.startStage(
      trickStage,
      BOUNDS,
      { extraSeconds: 0, tapRadiusBonus: 1, cowSpeedMultiplier: 1 },
      createDeterministicRng(19)
    );

    engine.update(0.5, createDeterministicRng(19));
    expect(onTickSpy).toHaveBeenCalledTimes(2);
    expect(onTickSpy.mock.calls[0][2]).toBe(0.5);

    const std = engine.getSnapshot().cows.find((c) => c.cowTypeId === 'standard')!;
    const trick = engine.getSnapshot().cows.find((c) => c.cowTypeId === 'trick')!;

    // First tap is cancelled by inputModifier returning null
    expect(engine.handleTap({ x: std.x, y: std.y })).toEqual({ hit: false });
    expect(engine.getSnapshot().cowsClicked).toBe(0);

    // Second tap is shifted by +15 on x (once for the active cowType), so tapping trick.x - 15 hits trick
    const trickRes = engine.handleTap({ x: trick.x - 15, y: trick.y });
    expect(trickRes).toMatchObject({
      hit: true,
      cowId: trick.id,
      cowTypeId: 'trick',
      outcome: 'triggerEffect',
      position: { x: trick.x, y: trick.y },
    });
    expect(engine.getSnapshot().status).toBe('playing');
    expect(engine.getSnapshot().cowsClicked).toBe(0);
    expect(engine.getSnapshot().cows).toHaveLength(3);

    // Tapping std.x - 15 collects standard cow and clears stage
    const stdRes = engine.handleTap({ x: std.x - 15, y: std.y });
    expect(stdRes.hit).toBe(true);
    expect(stdRes.outcome).toBe('collect');
    expect(engine.getSnapshot().status).toBe('cleared');
    expect(engine.getSnapshot().cowsClicked).toBe(1);
  });

  it('updates corral bounds via setBounds and clamps active cows inside the new bounds', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);
    const engine = new CorralEngine(registry);

    engine.startStage(
      registry.getStage(1)!,
      { xMin: 0, xMax: 390, yMin: 0, yMax: 500 },
      { extraSeconds: 0, tapRadiusBonus: 1, cowSpeedMultiplier: 1 },
      createDeterministicRng(13)
    );

    const smallerBounds: CorralBounds = { xMin: 50, xMax: 240, yMin: 60, yMax: 300 };
    engine.setBounds(smallerBounds);

    for (const cow of engine.getSnapshot().cows) {
      expect(cow.x).toBeGreaterThanOrEqual(smallerBounds.xMin + cow.radius);
      expect(cow.x).toBeLessThanOrEqual(smallerBounds.xMax - cow.radius);
      expect(cow.y).toBeGreaterThanOrEqual(smallerBounds.yMin + cow.radius);
      expect(cow.y).toBeLessThanOrEqual(smallerBounds.yMax - cow.radius);
    }

    engine.update(0.25, createDeterministicRng(13));
    for (const cow of engine.getSnapshot().cows) {
      expect(cow.x).toBeGreaterThanOrEqual(smallerBounds.xMin + cow.radius);
      expect(cow.x).toBeLessThanOrEqual(smallerBounds.xMax - cow.radius);
      expect(cow.y).toBeGreaterThanOrEqual(smallerBounds.yMin + cow.radius);
      expect(cow.y).toBeLessThanOrEqual(smallerBounds.yMax - cow.radius);
    }
  });
});
