import { PINTS_PER_BOTTLE } from './economy';
import type { SaveData, StreakResult } from './types';

const MS_PER_DAY = 86_400_000;
const MAX_STREAK_BOTTLES = 5;

function parseIsoDateUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return ms;
}

/** Formats a Date instance into local `YYYY-MM-DD` string for daily streak tracking. */
export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Evaluates and applies the daily streak bonus for `todayIsoDate` (`YYYY-MM-DD`).
 * Same-day visits are a no-op; consecutive days increment streak; missed days reset to 1.
 * Awards `min(streakCount, 5)` full Milk Bottles (`* 5` pints).
 */
export function applyDailyStreak(save: SaveData, todayIsoDate: string): StreakResult {
  if (save.lastPlayedDate === todayIsoDate) {
    return { save, awardedBottles: 0 };
  }

  const todayMs = parseIsoDateUtcMs(todayIsoDate);
  if (todayMs === null) {
    return { save, awardedBottles: 0 };
  }

  let nextStreak = 1;
  if (save.lastPlayedDate !== null) {
    const lastMs = parseIsoDateUtcMs(save.lastPlayedDate);
    if (lastMs !== null) {
      const diffDays = Math.round((todayMs - lastMs) / MS_PER_DAY);
      if (diffDays <= 0) {
        return { save, awardedBottles: 0 };
      }
      if (diffDays === 1) {
        nextStreak = save.streakCount + 1;
      }
    }
  }

  const awardedBottles = Math.min(nextStreak, MAX_STREAK_BOTTLES);
  const awardedPints = awardedBottles * PINTS_PER_BOTTLE;

  return {
    awardedBottles,
    save: {
      ...save,
      lastPlayedDate: todayIsoDate,
      streakCount: nextStreak,
      milkPints: save.milkPints + awardedPints,
    },
  };
}
