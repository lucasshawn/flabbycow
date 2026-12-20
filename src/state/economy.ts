import type {
  PurchaseUpgradeResult,
  SaveData,
  StageOutcome,
  StageOutcomeInput,
  UpgradeConfig,
  UpgradeEffects,
  UpgradeId,
  UpgradeLevels,
} from './types';

/** Number of pints in one full Gallon Milk Jar (1 Gallon = 4 Quarts = 8 Pints). */
export const PINTS_PER_BOTTLE = 8;
export const PINTS_PER_GALLON = PINTS_PER_BOTTLE;
export const PINTS_PER_QUART = 2;

/** Maximum level for each Barn Shop upgrade. */
export const UPGRADE_MAX_LEVEL = 5;

/** Milk Bottle costs for upgrading from level 0->1 through 4->5. */
export const UPGRADE_COSTS_BOTTLES: readonly number[] = [2, 4, 7, 11, 16];

/** Configuration table for all Barn Shop upgrades. */
export const UPGRADE_CONFIGS: Record<UpgradeId, UpgradeConfig> = {
  wideLasso: {
    id: 'wideLasso',
    name: 'Wide Lasso',
    description: '+10% tap hit-radius per level',
    maxLevel: UPGRADE_MAX_LEVEL,
    costsBottles: UPGRADE_COSTS_BOTTLES,
  },
  sleepyHay: {
    id: 'sleepyHay',
    name: 'Sleepy Hay',
    description: '-5% cow movement speed per level',
    maxLevel: UPGRADE_MAX_LEVEL,
    costsBottles: UPGRADE_COSTS_BOTTLES,
  },
  barnClock: {
    id: 'barnClock',
    name: 'Barn Clock',
    description: '+2s stage timer per level',
    maxLevel: UPGRADE_MAX_LEVEL,
    costsBottles: UPGRADE_COSTS_BOTTLES,
  },
  goldenUdders: {
    id: 'goldenUdders',
    name: 'Golden Udders',
    description: '+15% milk yield on stage clears per level',
    maxLevel: UPGRADE_MAX_LEVEL,
    costsBottles: UPGRADE_COSTS_BOTTLES,
  },
};

/**
 * Computes end-of-stage milk pints earned, time bonus, Golden Udders multiplier,
 * or pour-out penalty on timeout.
 */
export function computeStageOutcome(input: StageOutcomeInput): StageOutcome {
  const clickedPints = Math.max(0, Math.floor(input.cowsClicked));
  const cowsRemaining = Math.max(0, Math.floor(input.cowsRemaining));
  const timeRemaining = Math.max(0, input.timeRemaining);
  const goldenLevel = Math.max(0, input.goldenUddersLevel);
  const accuracyBonusPints =
    input.perfectAccuracy && clickedPints > 0 ? Math.max(2, Math.round(clickedPints * 0.2)) : 0;

  if (input.cleared) {
    const timeBonusPints = Math.floor(timeRemaining / 2);
    const rawPints = clickedPints + timeBonusPints + accuracyBonusPints;
    const netPints = Math.round(rawPints * (1 + 0.15 * goldenLevel));
    return {
      cleared: true,
      clickedPints,
      timeBonusPints,
      accuracyBonusPints,
      pouredOutPints: 0,
      rawPints,
      netPints,
    };
  }

  const pouredOutPints = Math.min(clickedPints, cowsRemaining);
  const rawPints = Math.max(0, clickedPints - cowsRemaining) + accuracyBonusPints;
  return {
    cleared: false,
    clickedPints,
    timeBonusPints: 0,
    accuracyBonusPints,
    pouredOutPints,
    rawPints,
    netPints: rawPints,
  };
}

export interface DairyVolumeBreakdown {
  gallons: number;
  quarts: number;
  pints: number;
  remainderPints: number;
}

/** Converts total pints into real US dairy units (gallons, quarts, pints). */
export function getDairyVolumeBreakdown(totalPints: number): DairyVolumeBreakdown {
  const clamped = Math.max(0, Math.floor(totalPints));
  const gallons = Math.floor(clamped / PINTS_PER_GALLON);
  const remainderPints = clamped % PINTS_PER_GALLON;
  const quarts = Math.floor(remainderPints / PINTS_PER_QUART);
  const pints = remainderPints % PINTS_PER_QUART;
  return { gallons, quarts, pints, remainderPints };
}

/** Breaks a pint balance into full Gallon jars and remainder pints (0..7). */
export function getBottleBreakdown(milkPints: number): {
  fullBottles: number;
  remainderPints: number;
} {
  const clamped = Math.max(0, Math.floor(milkPints));
  return {
    fullBottles: Math.floor(clamped / PINTS_PER_BOTTLE),
    remainderPints: clamped % PINTS_PER_BOTTLE,
  };
}

/** Returns the Milk Bottle cost for the next level of an upgrade, or null if maxed. */
export function getUpgradeCostBottles(upgradeId: UpgradeId, currentLevel: number): number | null {
  const config = UPGRADE_CONFIGS[upgradeId];
  if (!Number.isInteger(currentLevel) || currentLevel < 0 || currentLevel >= config.maxLevel) {
    return null;
  }
  return config.costsBottles[currentLevel] ?? null;
}

/** Derives active gameplay modifiers from the player's current upgrade levels. */
export function getUpgradeEffects(upgrades: UpgradeLevels): UpgradeEffects {
  return {
    tapRadiusBonus: Math.round((1 + 0.1 * upgrades.wideLasso) * 100) / 100,
    cowSpeedMultiplier: Math.round((1 - 0.05 * upgrades.sleepyHay) * 100) / 100,
    extraSeconds: 2 * upgrades.barnClock,
    milkYieldMultiplier: Math.round((1 + 0.15 * upgrades.goldenUdders) * 100) / 100,
  };
}

/**
 * Attempts to purchase the next level of an upgrade using banked milk pints.
 * Returns the original save unchanged if maxed or insufficient milk.
 */
export function purchaseUpgrade(save: SaveData, upgradeId: UpgradeId): PurchaseUpgradeResult {
  const currentLevel = save.upgrades[upgradeId];
  const costBottles = getUpgradeCostBottles(upgradeId, currentLevel);
  if (costBottles === null) {
    return { save, purchased: false, costBottles: 0 };
  }

  const costPints = costBottles * PINTS_PER_BOTTLE;
  if (save.milkPints < costPints) {
    return { save, purchased: false, costBottles };
  }

  return {
    purchased: true,
    costBottles,
    save: {
      ...save,
      milkPints: save.milkPints - costPints,
      upgrades: {
        ...save.upgrades,
        [upgradeId]: currentLevel + 1,
      },
    },
  };
}
