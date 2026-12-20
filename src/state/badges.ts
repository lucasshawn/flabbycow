import type {
  BadgeDefinition,
  BadgeEvaluationContext,
  BadgeEvaluationResult,
  BadgeId,
  SaveData,
} from './types';

interface BadgeRule {
  definition: BadgeDefinition;
  isUnlocked: (save: SaveData, context: BadgeEvaluationContext) => boolean;
}

const BADGE_RULES: readonly BadgeRule[] = [
  {
    definition: {
      id: 'first_roundup',
      name: 'First Roundup',
      description: 'Clear Stage 1.',
    },
    isUnlocked: (save, ctx) =>
      (ctx.cleared === true && ctx.stageId === 1) || save.clearedStages.includes(1),
  },
  {
    definition: {
      id: 'speed_milker',
      name: 'Speed Milker',
      description: 'Clear any stage with 10s or more remaining.',
    },
    isUnlocked: (_save, ctx) => ctx.cleared === true && (ctx.timeRemaining ?? 0) >= 10,
  },
  {
    definition: {
      id: 'no_spilled_milk',
      name: 'No Spilled Milk',
      description: 'Clear 3 stages in a row without timing out.',
    },
    isUnlocked: (save, ctx) => (ctx.consecutiveClears ?? save.consecutiveClears) >= 3,
  },
  {
    definition: {
      id: 'big_spender',
      name: 'Big Spender',
      description: 'Purchase 5 total Barn Shop upgrades.',
    },
    isUnlocked: (save) => {
      const totalLevels =
        save.upgrades.wideLasso +
        save.upgrades.sleepyHay +
        save.upgrades.barnClock +
        save.upgrades.goldenUdders;
      return totalLevels >= 5;
    },
  },
  {
    definition: {
      id: 'streak_keeper',
      name: 'Streak Keeper',
      description: 'Reach a 3-day Daily Streak.',
    },
    isUnlocked: (save) => save.streakCount >= 3,
  },
  {
    definition: {
      id: 'corral_champion',
      name: 'Corral Champion',
      description: 'Clear Stage 10.',
    },
    isUnlocked: (save, ctx) =>
      (ctx.cleared === true && ctx.stageId === 10) || save.clearedStages.includes(10),
  },
];

/** Ordered list of all 6 starter badge definitions for UI display. */
export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = BADGE_RULES.map(
  (rule) => rule.definition
);

/**
 * Evaluates all starter badge conditions against `save` and `context`,
 * appending any newly earned badges without duplicates.
 */
export function evaluateBadges(
  save: SaveData,
  context: BadgeEvaluationContext = {}
): BadgeEvaluationResult {
  const existing = new Set<BadgeId>(save.badges);
  const newlyUnlocked: BadgeId[] = [];

  for (const rule of BADGE_RULES) {
    if (existing.has(rule.definition.id)) {
      continue;
    }
    if (rule.isUnlocked(save, context)) {
      existing.add(rule.definition.id);
      newlyUnlocked.push(rule.definition.id);
    }
  }

  if (newlyUnlocked.length === 0) {
    return { save, newlyUnlocked: [] };
  }

  return {
    newlyUnlocked,
    save: {
      ...save,
      badges: [...save.badges, ...newlyUnlocked],
    },
  };
}
