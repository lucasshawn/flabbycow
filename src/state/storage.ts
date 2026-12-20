import type { BadgeId, SaveData, UpgradeId, UpgradeLevels } from './types';

/** LocalStorage key for persisting the versioned v1 player save payload. */
export const SAVE_STORAGE_KEY = 'flabby_cow_save_v1';

const UPGRADE_IDS: readonly UpgradeId[] = [
  'wideLasso',
  'sleepyHay',
  'barnClock',
  'goldenUdders',
];

const VALID_BADGE_IDS: ReadonlySet<BadgeId> = new Set<BadgeId>([
  'first_roundup',
  'speed_milker',
  'no_spilled_milk',
  'big_spender',
  'streak_keeper',
  'corral_champion',
]);

/** Creates a fresh default v1 SaveData object. */
export function createInitialSave(): SaveData {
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
  };
}

function toFiniteNonNegativeInt(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.floor(value));
}

function mergeUniqueSortedNumbers(a: readonly unknown[], b: readonly unknown[] = []): number[] {
  const unique = new Set<number>();
  for (const item of [...a, ...b]) {
    if (typeof item === 'number' && Number.isFinite(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique).sort((x, y) => x - y);
}

function mergeUniqueBadges(a: readonly unknown[], b: readonly unknown[] = []): BadgeId[] {
  const unique = new Set<BadgeId>();
  for (const item of [...a, ...b]) {
    if (typeof item === 'string' && VALID_BADGE_IDS.has(item as BadgeId)) {
      unique.add(item as BadgeId);
    }
  }
  return Array.from(unique);
}

/** Normalizes an untrusted JSON payload into a complete v1 SaveData object. */
export function normalizeSave(raw: unknown): SaveData {
  const defaults = createInitialSave();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return defaults;
  }

  const record = raw as Record<string, unknown>;
  const rawUpgrades =
    typeof record.upgrades === 'object' && record.upgrades !== null && !Array.isArray(record.upgrades)
      ? (record.upgrades as Record<string, unknown>)
      : {};

  const upgrades: UpgradeLevels = { ...defaults.upgrades };
  for (const id of UPGRADE_IDS) {
    upgrades[id] = toFiniteNonNegativeInt(rawUpgrades[id], 0);
  }

  return {
    version: 1,
    unlockedStage: Math.max(1, toFiniteNonNegativeInt(record.unlockedStage, defaults.unlockedStage)),
    clearedStages: Array.isArray(record.clearedStages)
      ? mergeUniqueSortedNumbers(record.clearedStages)
      : [],
    milkPints: toFiniteNonNegativeInt(record.milkPints, defaults.milkPints),
    upgrades,
    lastPlayedDate: typeof record.lastPlayedDate === 'string' ? record.lastPlayedDate : null,
    streakCount: toFiniteNonNegativeInt(record.streakCount, defaults.streakCount),
    consecutiveClears: toFiniteNonNegativeInt(record.consecutiveClears, defaults.consecutiveClears),
    claimedChests: Array.isArray(record.claimedChests)
      ? mergeUniqueSortedNumbers(record.claimedChests)
      : [],
    badges: Array.isArray(record.badges) ? mergeUniqueBadges(record.badges) : [],
  };
}

/** Loads the player's save from localStorage, falling back to defaults on missing/corrupt data. */
export function loadLocalSave(): SaveData {
  if (typeof localStorage === 'undefined') {
    return createInitialSave();
  }

  try {
    const rawJson = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!rawJson) {
      return createInitialSave();
    }
    return normalizeSave(JSON.parse(rawJson));
  } catch {
    return createInitialSave();
  }
}

/** Persists the player's save payload to localStorage when available. */
export function saveLocalSave(save: SaveData): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-browsing write errors gracefully.
  }
}

function selectMergedStreak(
  local: SaveData,
  cloud: SaveData
): { lastPlayedDate: string | null; streakCount: number } {
  if (local.lastPlayedDate && cloud.lastPlayedDate) {
    if (local.lastPlayedDate > cloud.lastPlayedDate) {
      return { lastPlayedDate: local.lastPlayedDate, streakCount: local.streakCount };
    }
    if (cloud.lastPlayedDate > local.lastPlayedDate) {
      return { lastPlayedDate: cloud.lastPlayedDate, streakCount: cloud.streakCount };
    }
    return {
      lastPlayedDate: local.lastPlayedDate,
      streakCount: Math.max(local.streakCount, cloud.streakCount),
    };
  }

  if (local.lastPlayedDate) {
    return { lastPlayedDate: local.lastPlayedDate, streakCount: local.streakCount };
  }
  if (cloud.lastPlayedDate) {
    return { lastPlayedDate: cloud.lastPlayedDate, streakCount: cloud.streakCount };
  }

  return {
    lastPlayedDate: null,
    streakCount: Math.max(local.streakCount, cloud.streakCount),
  };
}

/**
 * Safely merges a local guest save with a cloud save without losing progression,
 * upgrades, chests, badges, or the most recent daily streak.
 */
export function mergeSaves(local: SaveData, cloud: SaveData): SaveData {
  const upgrades: UpgradeLevels = {
    wideLasso: Math.max(local.upgrades.wideLasso, cloud.upgrades.wideLasso),
    sleepyHay: Math.max(local.upgrades.sleepyHay, cloud.upgrades.sleepyHay),
    barnClock: Math.max(local.upgrades.barnClock, cloud.upgrades.barnClock),
    goldenUdders: Math.max(local.upgrades.goldenUdders, cloud.upgrades.goldenUdders),
  };

  const streak = selectMergedStreak(local, cloud);

  return {
    version: 1,
    unlockedStage: Math.max(local.unlockedStage, cloud.unlockedStage),
    clearedStages: mergeUniqueSortedNumbers(local.clearedStages, cloud.clearedStages),
    milkPints: Math.max(local.milkPints, cloud.milkPints),
    upgrades,
    lastPlayedDate: streak.lastPlayedDate,
    streakCount: streak.streakCount,
    consecutiveClears: Math.max(local.consecutiveClears, cloud.consecutiveClears),
    claimedChests: mergeUniqueSortedNumbers(local.claimedChests, cloud.claimedChests),
    badges: mergeUniqueBadges(local.badges, cloud.badges),
  };
}
