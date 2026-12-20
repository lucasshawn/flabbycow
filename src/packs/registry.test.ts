import { describe, it, expect } from 'vitest';
import { PackRegistry } from './registry';
import { corePack } from './core';
import type { ContentPack, PackHookContext } from './types';
import type { CowEntity } from '../engine/types';

describe('PackRegistry & corePack', () => {
  it('registers corePack and exposes 10 ordered stages with exact values', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);

    const stages = registry.getAllStages();
    expect(stages).toHaveLength(10);

    const expected = [
      { id: 1, name: 'Sunny Meadow', count: 12, baseSpeed: 95, jukeRate: 0.45, durationSec: 20 },
      { id: 2, name: 'Clover Patch', count: 16, baseSpeed: 115, jukeRate: 0.6, durationSec: 20 },
      { id: 3, name: 'Haystack Hollow', count: 20, baseSpeed: 135, jukeRate: 0.8, durationSec: 22 },
      { id: 4, name: 'Muddy Creek', count: 24, baseSpeed: 155, jukeRate: 1.0, durationSec: 22 },
      { id: 5, name: 'Windmill Ridge', count: 28, baseSpeed: 175, jukeRate: 1.2, durationSec: 22 },
      { id: 6, name: 'Stampede Alley', count: 32, baseSpeed: 195, jukeRate: 1.4, durationSec: 24 },
      { id: 7, name: 'Thunder Pasture', count: 36, baseSpeed: 215, jukeRate: 1.6, durationSec: 24 },
      { id: 8, name: 'Wild Mustang', count: 42, baseSpeed: 235, jukeRate: 1.85, durationSec: 24 },
      { id: 9, name: 'Chaos Corral', count: 48, baseSpeed: 255, jukeRate: 2.1, durationSec: 25 },
      { id: 10, name: 'The Great Roundup', count: 55, baseSpeed: 280, jukeRate: 2.5, durationSec: 25 },
    ];

    stages.forEach((stage, index) => {
      const exp = expected[index];
      expect(stage.id).toBe(exp.id);
      expect(stage.name).toBe(exp.name);
      expect(stage.fieldId).toBe('classic_pasture');
      expect(stage.durationSec).toBe(exp.durationSec);
      expect(stage.spawns).toEqual([{ cowTypeId: 'standard', count: exp.count }]);
      expect(stage.baseSpeed).toBe(exp.baseSpeed);
      expect(stage.jukeRate).toBe(exp.jukeRate);
      expect(registry.getStage(exp.id)).toEqual(stage);
    });
  });

  it('exposes standard cow type and classic_pasture field from corePack', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);

    const standardCow = registry.getCowType('standard');
    expect(standardCow).toBeDefined();
    expect(standardCow?.id).toBe('standard');
    expect(standardCow?.spriteKey).toBe('cow-standard');
    expect(standardCow?.isRequiredToClear).toBe(true);

    const dummyCtx: PackHookContext = {
      bounds: { xMin: 0, xMax: 390, yMin: 0, yMax: 500 },
      cows: [],
      timeRemaining: 30,
    };
    const dummyCow: CowEntity = {
      id: 'cow-0',
      cowTypeId: 'standard',
      x: 100,
      y: 100,
      vx: 55,
      vy: 0,
      radius: 22,
      baseSpeed: 55,
      facing: 1,
      jukeCooldown: 1,
    };
    expect(standardCow?.onTap(dummyCtx, dummyCow)).toBe('collect');

    const field = registry.getField('classic_pasture');
    expect(field).toBeDefined();
    expect(field?.id).toBe('classic_pasture');
    expect(field?.backgroundSprite).toBe('pasture-bg');
    expect(field?.fenceSprite).toBe('fence-tile');
    expect(field?.speedMultiplier).toBe(1);
  });

  it('supports registering extension packs with custom hooks and sorted stage lookup', () => {
    const registry = new PackRegistry();
    const customPack: ContentPack = {
      id: 'mad-cows',
      name: 'Mad Cows Expansion',
      cowTypes: [
        {
          id: 'red_death',
          spriteKey: 'cow-red',
          isRequiredToClear: false,
          onTap: () => 'suddenDeath',
          onTick: (_ctx, cow, dt) => {
            cow.x += dt;
          },
          inputModifier: (_ctx, tapPoint) => ({ x: tapPoint.x + 10, y: tapPoint.y }),
        },
      ],
      fields: [
        {
          id: 'ice_rink',
          backgroundSprite: 'ice-bg',
          fenceSprite: 'ice-fence',
          speedMultiplier: 1.25,
        },
      ],
      stages: [
        {
          id: 12,
          name: 'Frozen Frenzy',
          fieldId: 'ice_rink',
          durationSec: 30,
          spawns: [
            { cowTypeId: 'standard', count: 20 },
            { cowTypeId: 'red_death', count: 3 },
          ],
          baseSpeed: 110,
          jukeRate: 0.7,
        },
        {
          id: 11,
          name: 'Slippery Slope',
          fieldId: 'ice_rink',
          durationSec: 30,
          spawns: [{ cowTypeId: 'standard', count: 15 }],
          baseSpeed: 90,
          jukeRate: 0.5,
        },
      ],
    };

    registry.registerPack(customPack);
    registry.registerPack(corePack);

    const allStages = registry.getAllStages();
    expect(allStages.map((s) => s.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(registry.getCowType('red_death')?.isRequiredToClear).toBe(false);
    expect(registry.getField('ice_rink')?.speedMultiplier).toBe(1.25);
    expect(registry.getCowType('nonexistent')).toBeUndefined();
    expect(registry.getField('nonexistent')).toBeUndefined();
    expect(registry.getStage(999)).toBeUndefined();
  });
});
