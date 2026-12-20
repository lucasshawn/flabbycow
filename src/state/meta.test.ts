import { describe, it, expect } from 'vitest';
import type { SaveData } from './types';
import {
  PINTS_PER_BOTTLE,
  UPGRADE_CONFIGS,
  UPGRADE_COSTS_BOTTLES,
  UPGRADE_MAX_LEVEL,
  computeStageOutcome,
  getUpgradeCostBottles,
  getUpgradeEffects,
  getDairyVolumeBreakdown,
  purchaseUpgrade,
} from './economy';
import { applyDailyStreak } from './streaks';
import { isChestEligible, getChestRewardBottles, claimChest } from './chests';
import { BADGE_DEFINITIONS, evaluateBadges } from './badges';

function makeSave(overrides: Partial<SaveData> = {}): SaveData {
  return {
    version: 1,
    unlockedStage: 1,
    clearedStages: [],
    milkPints: 0,
    upgrades: {
      wideLasso: 0,
      sleepyHay: 0,
      barnClock: 0,
      goldenUdders: 0,
    },
    lastPlayedDate: null,
    streakCount: 0,
    consecutiveClears: 0,
    claimedChests: [],
    badges: [],
    ...overrides,
  };
}

describe('milk economy & stage outcomes', () => {
  it('uses 8 pints per gallon jar (1 gal = 4 qt = 8 pt)', () => {
    expect(PINTS_PER_BOTTLE).toBe(8);
    expect(getDairyVolumeBreakdown(11)).toEqual({
      gallons: 1,
      quarts: 1,
      pints: 1,
      remainderPints: 3,
    });
  });

  it('computes cleared stage outcome with time bonus and golden udders level 0', () => {
    const outcome = computeStageOutcome({
      cleared: true,
      cowsClicked: 10,
      cowsRemaining: 0,
      timeRemaining: 10,
      goldenUddersLevel: 0,
    });

    expect(outcome.cleared).toBe(true);
    expect(outcome.clickedPints).toBe(10);
    expect(outcome.timeBonusPints).toBe(5);
    expect(outcome.rawPints).toBe(15);
    expect(outcome.netPints).toBe(15);
    expect(outcome.pouredOutPints).toBe(0);
  });

  it('floors time bonus per full 2 seconds remaining', () => {
    const outcome = computeStageOutcome({
      cleared: true,
      cowsClicked: 10,
      cowsRemaining: 0,
      timeRemaining: 9.9,
      goldenUddersLevel: 0,
    });

    expect(outcome.timeBonusPints).toBe(4);
    expect(outcome.netPints).toBe(14);
  });

  it('applies Golden Udders +15% per level multiplier with rounding on clear', () => {
    const outcome = computeStageOutcome({
      cleared: true,
      cowsClicked: 10,
      cowsRemaining: 0,
      timeRemaining: 10,
      goldenUddersLevel: 2,
    });

    expect(outcome.rawPints).toBe(15);
    expect(outcome.netPints).toBe(20); // Math.round(15 * 1.3) = 20
  });

  it('awards 100% accuracy bonus when perfectAccuracy is true', () => {
    const outcome = computeStageOutcome({
      cleared: true,
      cowsClicked: 10,
      cowsRemaining: 0,
      timeRemaining: 10,
      goldenUddersLevel: 0,
      perfectAccuracy: true,
    });

    expect(outcome.accuracyBonusPints).toBe(2);
    expect(outcome.netPints).toBe(17);
  });

  it('computes timeout pour-out penalty and floors netPints at 0', () => {
    const partial = computeStageOutcome({
      cleared: false,
      cowsClicked: 7,
      cowsRemaining: 3,
      timeRemaining: 0,
      goldenUddersLevel: 5,
    });
    expect(partial.timeBonusPints).toBe(0);
    expect(partial.pouredOutPints).toBe(3);
    expect(partial.netPints).toBe(4);

    const floored = computeStageOutcome({
      cleared: false,
      cowsClicked: 2,
      cowsRemaining: 8,
      timeRemaining: 0,
      goldenUddersLevel: 0,
    });
    expect(floored.pouredOutPints).toBe(2);
    expect(floored.netPints).toBe(0);
    expect(floored.timeBonusPints).toBe(0);
  });
});

describe('Barn Shop upgrades', () => {
  it('defines 4 upgrades with max level 5 and costs [2, 4, 7, 11, 16]', () => {
    expect(UPGRADE_MAX_LEVEL).toBe(5);
    expect(UPGRADE_COSTS_BOTTLES).toEqual([2, 4, 7, 11, 16]);
    expect(Object.keys(UPGRADE_CONFIGS).sort()).toEqual([
      'barnClock',
      'goldenUdders',
      'sleepyHay',
      'wideLasso',
    ]);
    expect(getUpgradeCostBottles('wideLasso', 0)).toBe(2);
    expect(getUpgradeCostBottles('wideLasso', 4)).toBe(16);
    expect(getUpgradeCostBottles('wideLasso', 5)).toBeNull();
  });

  it('computes upgrade effects accurately', () => {
    const base = getUpgradeEffects({
      wideLasso: 0,
      sleepyHay: 0,
      barnClock: 0,
      goldenUdders: 0,
    });
    expect(base).toEqual({
      tapRadiusBonus: 1,
      cowSpeedMultiplier: 1,
      extraSeconds: 0,
      milkYieldMultiplier: 1,
    });

    const upgraded = getUpgradeEffects({
      wideLasso: 3,
      sleepyHay: 4,
      barnClock: 5,
      goldenUdders: 2,
    });
    expect(upgraded.tapRadiusBonus).toBeCloseTo(1.3);
    expect(upgraded.cowSpeedMultiplier).toBeCloseTo(0.8);
    expect(upgraded.extraSeconds).toBe(10);
    expect(upgraded.milkYieldMultiplier).toBeCloseTo(1.3);
  });

  it('purchases upgrade, deducts costBottles * 8 pints, and rejects insufficient milk or max level', () => {
    const save = makeSave({ milkPints: 24 });
    const first = purchaseUpgrade(save, 'wideLasso');

    expect(first.purchased).toBe(true);
    expect(first.costBottles).toBe(2);
    expect(first.save.milkPints).toBe(8); // 24 - 2*8
    expect(first.save.upgrades.wideLasso).toBe(1);
    expect(save.milkPints).toBe(24); // immutable

    // Level 1 -> 2 costs 4 gallons (32 pints); only 8 pints left
    const insufficient = purchaseUpgrade(first.save, 'wideLasso');
    expect(insufficient.purchased).toBe(false);
    expect(insufficient.save).toBe(first.save);

    const maxedSave = makeSave({
      milkPints: 500,
      upgrades: { wideLasso: 5, sleepyHay: 0, barnClock: 0, goldenUdders: 0 },
    });
    const maxed = purchaseUpgrade(maxedSave, 'wideLasso');
    expect(maxed.purchased).toBe(false);
    expect(maxed.save).toBe(maxedSave);
  });
});

describe('Daily Streaks', () => {
  it('starts streak at 1 on first play and awards 1 gallon (8 pints)', () => {
    const save = makeSave();
    const res = applyDailyStreak(save, '2026-12-19');

    expect(res.awardedBottles).toBe(1);
    expect(res.save.streakCount).toBe(1);
    expect(res.save.lastPlayedDate).toBe('2026-12-19');
    expect(res.save.milkPints).toBe(8);
  });

  it('is a no-op on the same day', () => {
    const save = makeSave({
      lastPlayedDate: '2026-12-19',
      streakCount: 2,
      milkPints: 10,
    });
    const res = applyDailyStreak(save, '2026-12-19');

    expect(res.awardedBottles).toBe(0);
    expect(res.save.streakCount).toBe(2);
    expect(res.save.milkPints).toBe(10);
  });

  it('increments streak on consecutive day and caps bonus at 5 bottles', () => {
    const day1 = makeSave({
      lastPlayedDate: '2026-12-31',
      streakCount: 4,
      milkPints: 0,
    });
    const day5 = applyDailyStreak(day1, '2027-01-01');
    expect(day5.awardedBottles).toBe(5);
    expect(day5.save.streakCount).toBe(5);
    expect(day5.save.milkPints).toBe(40);

    const day6 = applyDailyStreak(day5.save, '2027-01-02');
    expect(day6.awardedBottles).toBe(5);
    expect(day6.save.streakCount).toBe(6);
    expect(day6.save.milkPints).toBe(80);
  });

  it('resets streak to 1 when a day is missed', () => {
    const save = makeSave({
      lastPlayedDate: '2026-12-17',
      streakCount: 4,
      milkPints: 10,
    });
    const res = applyDailyStreak(save, '2026-12-19');

    expect(res.awardedBottles).toBe(1);
    expect(res.save.streakCount).toBe(1);
    expect(res.save.lastPlayedDate).toBe('2026-12-19');
    expect(res.save.milkPints).toBe(18);
  });
});

describe('Bonus Chests', () => {
  it('identifies eligible chest stages (3, 6, 9, 10) and prevents claiming twice', () => {
    const save = makeSave();
    expect(isChestEligible(save, 1)).toBe(false);
    expect(isChestEligible(save, 3)).toBe(true);
    expect(isChestEligible(save, 6)).toBe(true);
    expect(isChestEligible(save, 9)).toBe(true);
    expect(isChestEligible(save, 10)).toBe(true);

    const claimed3 = claimChest(save, 3, () => 0);
    expect(claimed3.claimed).toBe(true);
    expect(claimed3.awardedBottles).toBe(3);
    expect(claimed3.save.milkPints).toBe(24);
    expect(claimed3.save.claimedChests).toContain(3);
    expect(isChestEligible(claimed3.save, 3)).toBe(false);

    const duplicate = claimChest(claimed3.save, 3, () => 0.9);
    expect(duplicate.claimed).toBe(false);
    expect(duplicate.awardedBottles).toBe(0);
    expect(duplicate.save.milkPints).toBe(24);
  });

  it('awards 3..6 bottles for stages 3/6/9 and 10 bottles for stage 10', () => {
    expect(getChestRewardBottles(3, () => 0)).toBe(3);
    expect(getChestRewardBottles(6, () => 0.5)).toBe(5);
    expect(getChestRewardBottles(9, () => 0.999)).toBe(6);
    expect(getChestRewardBottles(10)).toBe(10);
    expect(getChestRewardBottles(2)).toBe(0);

    const res10 = claimChest(makeSave(), 10);
    expect(res10.claimed).toBe(true);
    expect(res10.awardedBottles).toBe(10);
    expect(res10.save.milkPints).toBe(80);
  });
});

describe('Badges', () => {
  it('defines all 6 starter badges', () => {
    expect(BADGE_DEFINITIONS).toHaveLength(6);
  });

  it('unlocks all 6 starter badges on their exact conditions without duplicates', () => {
    // 1. first_roundup & 2. speed_milker
    const res1 = evaluateBadges(makeSave(), {
      stageId: 1,
      cleared: true,
      timeRemaining: 10,
      consecutiveClears: 1,
    });
    expect(res1.newlyUnlocked).toEqual(['first_roundup', 'speed_milker']);
    expect(res1.save.badges).toEqual(['first_roundup', 'speed_milker']);

    // Does not unlock speed_milker at 9.9s or duplicate first_roundup
    const resLowTime = evaluateBadges(makeSave(), {
      stageId: 1,
      cleared: true,
      timeRemaining: 9.9,
      consecutiveClears: 1,
    });
    expect(resLowTime.newlyUnlocked).toEqual(['first_roundup']);

    // 3. no_spilled_milk
    const res3 = evaluateBadges(res1.save, {
      stageId: 2,
      cleared: true,
      timeRemaining: 4,
      consecutiveClears: 3,
    });
    expect(res3.newlyUnlocked).toEqual(['no_spilled_milk']);

    // 4. big_spender
    const bigSpenderSave = {
      ...res3.save,
      upgrades: {
        wideLasso: 2,
        sleepyHay: 2,
        barnClock: 1,
        goldenUdders: 0,
      },
    };
    const res4 = evaluateBadges(bigSpenderSave);
    expect(res4.newlyUnlocked).toEqual(['big_spender']);

    // 5. streak_keeper
    const streakSave = { ...res4.save, streakCount: 3 };
    const res5 = evaluateBadges(streakSave);
    expect(res5.newlyUnlocked).toEqual(['streak_keeper']);

    // 6. corral_champion
    const res6 = evaluateBadges(res5.save, {
      stageId: 10,
      cleared: true,
      timeRemaining: 2,
      consecutiveClears: 4,
    });
    expect(res6.newlyUnlocked).toEqual(['corral_champion']);
    expect(res6.save.badges).toHaveLength(6);

    // Calling again unlocks nothing new
    const repeat = evaluateBadges(res6.save, {
      stageId: 10,
      cleared: true,
      timeRemaining: 20,
      consecutiveClears: 5,
    });
    expect(repeat.newlyUnlocked).toEqual([]);
  });
});
