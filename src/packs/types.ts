import type { CorralBounds, CowEntity, Vec2 } from '../engine/types';

export type TapOutcome = 'collect' | 'suddenDeath' | 'triggerEffect';

/** Runtime context passed to extension pack cow hooks during a stage. */
export interface PackHookContext {
  bounds: CorralBounds;
  cows: CowEntity[];
  timeRemaining: number;
}

/** Definition for a cow variant and its lifecycle/input hooks. */
export interface CowTypeDefinition {
  id: string;
  spriteKey: string;
  isRequiredToClear: boolean;
  onTap(ctx: PackHookContext, cow: CowEntity): TapOutcome;
  onTick?(ctx: PackHookContext, cow: CowEntity, dt: number): void;
  inputModifier?(ctx: PackHookContext, tapPoint: Vec2): Vec2 | null;
}

/** Definition for a corral pasture theme and movement modifier. */
export interface FieldDefinition {
  id: string;
  backgroundSprite: string;
  fenceSprite: string;
  speedMultiplier: number;
}

/** Spawn group entry specifying how many cows of a given type appear in a stage. */
export interface StageSpawn {
  cowTypeId: string;
  count: number;
}

/** Definition for a playable stage configuration. */
export interface StageDefinition {
  id: number;
  name: string;
  fieldId: string;
  durationSec: number;
  spawns: StageSpawn[];
  baseSpeed: number;
  jukeRate: number;
}

/** Self-contained extension pack bundling cow types, fields, and stages. */
export interface ContentPack {
  id: string;
  name: string;
  cowTypes: CowTypeDefinition[];
  fields: FieldDefinition[];
  stages: StageDefinition[];
}
