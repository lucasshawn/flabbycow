/** Identifiers for the four Barn Shop upgrades. */
export type UpgradeId = 'wideLasso' | 'sleepyHay' | 'barnClock' | 'goldenUdders';

/** Current level (0..5) for each Barn Shop upgrade. */
export type UpgradeLevels = Record<UpgradeId, number>;

/** Identifiers for the six starter achievement badges. */
export type BadgeId =
  | 'first_roundup'
  | 'speed_milker'
  | 'no_spilled_milk'
  | 'big_spender'
  | 'streak_keeper'
  | 'corral_champion';

/** Cumulative all-up career telemetry for a player across all stages. */
export interface PlayerCareerStats {
  gamesPlayed: number;
  gamesCleared: number;
  totalHits: number;
  totalTaps: number;
  totalElapsedSec: number;
  bestClicksPerMin: number;
  perfectAccuracyRuns: number;
}

/** Versioned player save payload persisted locally and synced to cloud. */
export interface SaveData {
  version: 1;
  unlockedStage: number;
  clearedStages: number[];
  milkPints: number;
  upgrades: UpgradeLevels;
  lastPlayedDate: string | null;
  streakCount: number;
  consecutiveClears: number;
  claimedChests: number[];
  badges: BadgeId[];
  stats?: PlayerCareerStats;
}

/** Inputs required to compute end-of-stage milk earnings or pour-out penalty. */
export interface StageOutcomeInput {
  cleared: boolean;
  cowsClicked: number;
  cowsRemaining: number;
  timeRemaining: number;
  goldenUddersLevel: number;
  perfectAccuracy?: boolean;
}

/** Computed end-of-stage milk breakdown in pints. */
export interface StageOutcome {
  cleared: boolean;
  clickedPints: number;
  timeBonusPints: number;
  accuracyBonusPints: number;
  pouredOutPints: number;
  rawPints: number;
  netPints: number;
}

/** Static metadata and cost schedule for a Barn Shop upgrade. */
export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  costsBottles: readonly number[];
}

/** Derived gameplay modifiers computed from current Barn Shop upgrade levels. */
export interface UpgradeEffects {
  tapRadiusBonus: number;
  cowSpeedMultiplier: number;
  extraSeconds: number;
  milkYieldMultiplier: number;
}

/** Result of attempting to purchase a Barn Shop upgrade. */
export interface PurchaseUpgradeResult {
  save: SaveData;
  purchased: boolean;
  costBottles: number;
}

/** Result of evaluating the player's daily login streak. */
export interface StreakResult {
  save: SaveData;
  awardedBottles: number;
}

/** Result of attempting to claim a milestone Bonus Chest. */
export interface ChestClaimResult {
  save: SaveData;
  claimed: boolean;
  awardedBottles: number;
  mysteryBonusLabel?: string;
}

/** Metadata describing an unlockable achievement badge. */
export interface BadgeDefinition {
  id: BadgeId;
  name: string;
  description: string;
}

/** Context passed into badge evaluation after a stage, shop purchase, or streak update. */
export interface BadgeEvaluationContext {
  stageId?: number;
  cleared?: boolean;
  timeRemaining?: number;
  consecutiveClears?: number;
}

/** Result of evaluating newly unlocked badges against the player's save and context. */
export interface BadgeEvaluationResult {
  save: SaveData;
  newlyUnlocked: BadgeId[];
}
