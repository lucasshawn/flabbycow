import {
  clampCowToBounds,
  findLassoedCows,
  scareNearbyCows,
  spawnNonOverlappingCows,
  stepCows,
} from './physics';
import type { CorralBounds, CowEntity, CowSpawnSpec, Vec2 } from './types';
import type { PackRegistry } from '../packs/registry';
import type { PackHookContext, StageDefinition, TapOutcome } from '../packs/types';

/** Default cow collision radius normalized to a 390px logical corral width. */
const DEFAULT_COW_RADIUS = 22;

export type EngineStatus = 'idle' | 'playing' | 'cleared' | 'timeout' | 'suddenDeath';

/** Runtime modifiers applied to a stage from upgrades or viewport scaling. */
export interface EngineModifiers {
  extraSeconds: number;
  tapRadiusBonus: number;
  cowSpeedMultiplier: number;
  cowRadius?: number;
}

/** Read-only snapshot of the current corral engine state for UI and rendering. */
export interface EngineSnapshot {
  status: EngineStatus;
  stageId: number | null;
  timeRemaining: number;
  durationSec: number;
  cows: readonly CowEntity[];
  cowsClicked: number;
  cowsRemaining: number;
  speedMultiplier: number;
}

/** Result returned from processing a player tap inside the corral. */
export interface TapResult {
  hit: boolean;
  cowId?: string;
  cowTypeId?: string;
  outcome?: TapOutcome;
  position?: Vec2;
  lassoedCount?: number;
  collectedPositions?: Vec2[];
  scaredPositions?: Vec2[];
}

const DEFAULT_BOUNDS: CorralBounds = { xMin: 0, xMax: 390, yMin: 0, yMax: 500 };
const DEFAULT_MODIFIERS: EngineModifiers = {
  extraSeconds: 0,
  tapRadiusBonus: 1,
  cowSpeedMultiplier: 1,
};

/**
 * Pure TypeScript stage loop, countdown timer, and extension-pack hook runner
 * for the Flabby Cow corral simulation.
 */
export class CorralEngine {
  private readonly registry: PackRegistry;
  private status: EngineStatus = 'idle';
  private stage: StageDefinition | null = null;
  private bounds: CorralBounds = { ...DEFAULT_BOUNDS };
  private modifiers: EngineModifiers = { ...DEFAULT_MODIFIERS };
  private cows: CowEntity[] = [];
  private timeRemaining = 0;
  private durationSec = 0;
  private cowsClicked = 0;
  private speedMultiplier = 1;

  constructor(registry: PackRegistry) {
    this.registry = registry;
  }

  /** Initializes and starts a playable stage with spawned non-overlapping cows. */
  startStage(
    stage: StageDefinition,
    bounds: CorralBounds,
    modifiers: EngineModifiers,
    rng: () => number = Math.random
  ): void {
    this.stage = stage;
    this.bounds = { ...bounds };
    this.modifiers = { ...modifiers };
    this.status = 'playing';
    this.durationSec = Math.max(0, stage.durationSec + modifiers.extraSeconds);
    this.timeRemaining = this.durationSec;
    this.cowsClicked = 0;

    const field = this.registry.getField(stage.fieldId);
    this.speedMultiplier = (field?.speedMultiplier ?? 1) * modifiers.cowSpeedMultiplier;

    const cowRadius = modifiers.cowRadius ?? DEFAULT_COW_RADIUS;
    const specs: CowSpawnSpec[] = stage.spawns.map((spawn) => ({
      cowTypeId: spawn.cowTypeId,
      count: spawn.count,
      speed: stage.baseSpeed,
      radius: cowRadius,
    }));

    this.cows = spawnNonOverlappingCows(specs, this.bounds, rng);
  }

  /** Updates corral bounds during active play and clamps all cows inside the new bounds. */
  setBounds(bounds: CorralBounds): void {
    this.bounds = { ...bounds };
    for (const cow of this.cows) {
      clampCowToBounds(cow, this.bounds);
    }
  }

  /** Advances the countdown timer, pack `onTick` hooks, and cow physics by `dt` seconds. */
  update(dt: number, rng: () => number = Math.random): void {
    if (this.status !== 'playing' || !this.stage || dt <= 0) {
      return;
    }

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.status = 'timeout';
      return;
    }

    const prevRequired = this.countRequiredCows();
    const ctx = this.createHookContext();
    for (const cow of [...this.cows]) {
      const cowType = this.registry.getCowType(cow.cowTypeId);
      cowType?.onTick?.(ctx, cow, dt);
    }

    stepCows(this.cows, this.bounds, dt, this.stage.jukeRate, this.speedMultiplier, rng);

    if (prevRequired > 0 && this.countRequiredCows() === 0) {
      this.status = 'cleared';
    }
  }

  /** Processes a tap coordinate through active `inputModifier` hooks, hit-testing, and `onTap`. */
  handleTap(point: Vec2): TapResult {
    if (this.status !== 'playing') {
      return { hit: false };
    }

    const ctx = this.createHookContext();
    const effectivePoint = this.applyInputModifiers(ctx, point);
    if (!effectivePoint) {
      return { hit: false };
    }

    const lassoedCows = findLassoedCows(this.cows, effectivePoint, this.modifiers.tapRadiusBonus);
    if (lassoedCows.length === 0) {
      const scared = scareNearbyCows(this.cows, effectivePoint);
      return {
        hit: false,
        position: effectivePoint,
        scaredPositions: scared.map((c) => ({ x: c.x, y: c.y })),
      };
    }

    const prevRequired = this.countRequiredCows();
    const collectedIds = new Set<string>();
    const collectedPositions: Vec2[] = [];
    let primaryOutcome: TapOutcome = 'collect';

    for (const tappedCow of lassoedCows) {
      const cowType = this.registry.getCowType(tappedCow.cowTypeId);
      const outcome: TapOutcome = cowType ? cowType.onTap(ctx, tappedCow) : 'collect';

      if (outcome === 'collect') {
        collectedIds.add(tappedCow.id);
        collectedPositions.push({ x: tappedCow.x, y: tappedCow.y });
      } else if (outcome === 'suddenDeath') {
        primaryOutcome = 'suddenDeath';
        this.status = 'suddenDeath';
        break;
      } else {
        primaryOutcome = outcome;
      }
    }

    if (collectedIds.size > 0) {
      this.cows = this.cows.filter((cow) => !collectedIds.has(cow.id));
      this.cowsClicked += collectedIds.size;
      if (this.status === 'playing' && this.countRequiredCows() === 0) {
        this.status = 'cleared';
      }
    } else if (prevRequired > 0 && this.status === 'playing' && this.countRequiredCows() === 0) {
      this.status = 'cleared';
    }

    const firstCow = lassoedCows[0];
    return {
      hit: true,
      cowId: firstCow.id,
      cowTypeId: firstCow.cowTypeId,
      outcome: primaryOutcome,
      position: { x: firstCow.x, y: firstCow.y },
      lassoedCount: collectedIds.size,
      collectedPositions,
    };
  }

  /** Returns a read-only snapshot of the current engine state. */
  getSnapshot(): EngineSnapshot {
    return {
      status: this.status,
      stageId: this.stage ? this.stage.id : null,
      timeRemaining: this.timeRemaining,
      durationSec: this.durationSec,
      cows: [...this.cows],
      cowsClicked: this.cowsClicked,
      cowsRemaining: this.countRequiredCows(),
      speedMultiplier: this.speedMultiplier,
    };
  }

  private createHookContext(): PackHookContext {
    return {
      bounds: this.bounds,
      cows: this.cows,
      timeRemaining: this.timeRemaining,
    };
  }

  private applyInputModifiers(ctx: PackHookContext, point: Vec2): Vec2 | null {
    let currentPoint: Vec2 | null = { x: point.x, y: point.y };
    const seenTypeIds = new Set<string>();

    for (const cow of this.cows) {
      if (seenTypeIds.has(cow.cowTypeId)) {
        continue;
      }
      seenTypeIds.add(cow.cowTypeId);

      const cowType = this.registry.getCowType(cow.cowTypeId);
      if (cowType?.inputModifier) {
        currentPoint = cowType.inputModifier(ctx, currentPoint);
        if (currentPoint === null) {
          return null;
        }
      }
    }

    return currentPoint;
  }

  private countRequiredCows(): number {
    let count = 0;
    for (const cow of this.cows) {
      const cowType = this.registry.getCowType(cow.cowTypeId);
      if (cowType?.isRequiredToClear) {
        count += 1;
      }
    }
    return count;
  }
}
