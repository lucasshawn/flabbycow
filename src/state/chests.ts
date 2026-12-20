import { PINTS_PER_BOTTLE, UPGRADE_CONFIGS, UPGRADE_MAX_LEVEL } from './economy';
import type { ChestClaimResult, SaveData, UpgradeId } from './types';

interface ChestRewardRange {
  minBottles: number;
  maxBottles: number;
}

const CHEST_REWARDS: Record<number, ChestRewardRange> = {
  3: { minBottles: 3, maxBottles: 6 },
  6: { minBottles: 3, maxBottles: 6 },
  9: { minBottles: 3, maxBottles: 6 },
  10: { minBottles: 10, maxBottles: 10 },
};

export const CHEST_STAGE_IDS: readonly number[] = Object.keys(CHEST_REWARDS).map(Number);

/** Returns true if `stageId` grants a Bonus Chest and has not yet been claimed. */
export function isChestEligible(save: SaveData, stageId: number): boolean {
  return stageId in CHEST_REWARDS && !save.claimedChests.includes(stageId);
}

/**
 * Computes the Milk Bottle reward for a chest stage (`3..6` for stages 3, 6, 9;
 * `10` for stage 10). Returns `0` for non-chest stages.
 */
export function getChestRewardBottles(stageId: number, rng: () => number = Math.random): number {
  const range = CHEST_REWARDS[stageId];
  if (!range) {
    return 0;
  }

  if (range.minBottles === range.maxBottles) {
    return range.minBottles;
  }

  const span = range.maxBottles - range.minBottles + 1;
  const clampedRoll = Math.min(0.999999, Math.max(0, rng()));
  return range.minBottles + Math.floor(clampedRoll * span);
}

/**
 * Claims the Bonus Chest for `stageId` if eligible and not previously claimed,
 * banking `awardedBottles * 5` pints into `save.milkPints`.
 */
export function claimChest(
  save: SaveData,
  stageId: number,
  rng: () => number = Math.random
): ChestClaimResult {
  if (!isChestEligible(save, stageId)) {
    return { save, claimed: false, awardedBottles: 0 };
  }

  const awardedBottles = getChestRewardBottles(stageId, rng);
  let awardedPints = awardedBottles * PINTS_PER_BOTTLE;

  const upgradeIds = Object.keys(UPGRADE_CONFIGS) as UpgradeId[];
  const eligibleUpgrades = upgradeIds.filter((id) => save.upgrades[id] < UPGRADE_MAX_LEVEL);
  let nextUpgrades = save.upgrades;
  let mysteryBonusLabel: string;

  if (eligibleUpgrades.length > 0) {
    const idx = Math.floor(Math.min(0.999999, Math.max(0, rng())) * eligibleUpgrades.length);
    const chosenId = eligibleUpgrades[idx];
    nextUpgrades = {
      ...save.upgrades,
      [chosenId]: save.upgrades[chosenId] + 1,
    };
    mysteryBonusLabel = `🎁 Free Farm Upgrade: +1 ${UPGRADE_CONFIGS[chosenId].name}!`;
  } else {
    awardedPints += 2 * PINTS_PER_BOTTLE;
    mysteryBonusLabel = '🌟 Golden Stash: +2 Extra Milk Bottles!';
  }

  return {
    claimed: true,
    awardedBottles,
    mysteryBonusLabel,
    save: {
      ...save,
      milkPints: save.milkPints + awardedPints,
      upgrades: nextUpgrades,
      claimedChests: [...save.claimedChests, stageId],
    },
  };
}
