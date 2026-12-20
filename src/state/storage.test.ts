import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveData } from './types';
import {
  SAVE_STORAGE_KEY,
  createInitialSave,
  loadLocalSave,
  mergeSaves,
  saveLocalSave,
} from './storage';
import { isCloudEnabled } from '../cloud/supabaseClient';
import { fetchCloudSave, pushCloudSave, syncOnSignIn } from '../cloud/syncService';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function makeSave(overrides: Partial<SaveData> = {}): SaveData {
  return {
    ...createInitialSave(),
    ...overrides,
    upgrades: {
      ...createInitialSave().upgrades,
      ...(overrides.upgrades ?? {}),
    },
  };
}

describe('local storage persistence', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the expected storage key and creates initial save defaults', () => {
    expect(SAVE_STORAGE_KEY).toBe('flabby_cow_save_v1');

    const initial = createInitialSave();
    expect(initial).toEqual({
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
      stats: {
        gamesPlayed: 0,
        gamesCleared: 0,
        totalHits: 0,
        totalTaps: 0,
        totalElapsedSec: 0,
        bestClicksPerMin: 0,
        perfectAccuracyRuns: 0,
      },
    });

    // Returns a fresh instance each time
    initial.badges.push('first_roundup');
    expect(createInitialSave().badges).toEqual([]);
  });

  it('returns initial save when storage is empty or contains corrupt/non-object JSON', () => {
    expect(loadLocalSave()).toEqual(createInitialSave());

    localStorage.setItem(SAVE_STORAGE_KEY, '{not-valid-json');
    expect(loadLocalSave()).toEqual(createInitialSave());

    localStorage.setItem(SAVE_STORAGE_KEY, 'null');
    expect(loadLocalSave()).toEqual(createInitialSave());

    localStorage.setItem(SAVE_STORAGE_KEY, '[]');
    expect(loadLocalSave()).toEqual(createInitialSave());
  });

  it('merges partial stored JSON with default fields', () => {
    localStorage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        unlockedStage: 4,
        milkPints: 35,
        upgrades: { wideLasso: 2 },
      })
    );

    const loaded = loadLocalSave();
    expect(loaded.version).toBe(1);
    expect(loaded.unlockedStage).toBe(4);
    expect(loaded.milkPints).toBe(35);
    expect(loaded.upgrades).toEqual({
      wideLasso: 2,
      sleepyHay: 0,
      barnClock: 0,
      goldenUdders: 0,
    });
    expect(loaded.clearedStages).toEqual([]);
    expect(loaded.claimedChests).toEqual([]);
    expect(loaded.badges).toEqual([]);
  });

  it('saves and loads SaveData round-trip', () => {
    const save = makeSave({
      unlockedStage: 6,
      clearedStages: [1, 2, 3, 4, 5],
      milkPints: 42,
      upgrades: { wideLasso: 2, sleepyHay: 1, barnClock: 3, goldenUdders: 0 },
      lastPlayedDate: '2026-12-19',
      streakCount: 4,
      consecutiveClears: 2,
      claimedChests: [3],
      badges: ['first_roundup', 'big_spender'],
    });

    saveLocalSave(save);
    expect(loadLocalSave()).toEqual(save);
  });

  it('handles missing localStorage gracefully', () => {
    vi.stubGlobal('localStorage', undefined);
    const save = makeSave({ milkPints: 10 });
    expect(() => saveLocalSave(save)).not.toThrow();
    expect(loadLocalSave()).toEqual(createInitialSave());
  });
});

describe('mergeSaves', () => {
  it('takes max for numeric progression fields and per-upgrade levels', () => {
    const local = makeSave({
      unlockedStage: 5,
      milkPints: 20,
      consecutiveClears: 1,
      upgrades: { wideLasso: 3, sleepyHay: 1, barnClock: 2, goldenUdders: 0 },
    });
    const cloud = makeSave({
      unlockedStage: 3,
      milkPints: 45,
      consecutiveClears: 4,
      upgrades: { wideLasso: 1, sleepyHay: 4, barnClock: 2, goldenUdders: 2 },
    });

    const merged = mergeSaves(local, cloud);
    expect(merged.unlockedStage).toBe(5);
    expect(merged.milkPints).toBe(45);
    expect(merged.consecutiveClears).toBe(4);
    expect(merged.upgrades).toEqual({
      wideLasso: 3,
      sleepyHay: 4,
      barnClock: 2,
      goldenUdders: 2,
    });
  });

  it('computes sorted unique union for claimedChests and clearedStages, and unique union for badges', () => {
    const local = makeSave({
      clearedStages: [3, 1, 2],
      claimedChests: [6, 3],
      badges: ['first_roundup', 'speed_milker'],
    });
    const cloud = makeSave({
      clearedStages: [2, 4],
      claimedChests: [3, 9],
      badges: ['speed_milker', 'streak_keeper'],
    });

    const merged = mergeSaves(local, cloud);
    expect(merged.clearedStages).toEqual([1, 2, 3, 4]);
    expect(merged.claimedChests).toEqual([3, 6, 9]);
    expect(merged.badges).toEqual(['first_roundup', 'speed_milker', 'streak_keeper']);
  });

  it('keeps the entry with the newer lastPlayedDate and tie-breaks by higher streakCount', () => {
    // Cloud is newer even though its streakCount is lower (streak was reset on newer day)
    const olderLocal = makeSave({ lastPlayedDate: '2026-12-18', streakCount: 5 });
    const newerCloud = makeSave({ lastPlayedDate: '2026-12-20', streakCount: 1 });
    const mergedNewerCloud = mergeSaves(olderLocal, newerCloud);
    expect(mergedNewerCloud.lastPlayedDate).toBe('2026-12-20');
    expect(mergedNewerCloud.streakCount).toBe(1);

    // Local is newer
    const newerLocal = makeSave({ lastPlayedDate: '2026-12-21', streakCount: 2 });
    const mergedNewerLocal = mergeSaves(newerLocal, newerCloud);
    expect(mergedNewerLocal.lastPlayedDate).toBe('2026-12-21');
    expect(mergedNewerLocal.streakCount).toBe(2);

    // Null vs non-null date
    const noDate = makeSave({ lastPlayedDate: null, streakCount: 0 });
    const withDate = makeSave({ lastPlayedDate: '2026-12-19', streakCount: 2 });
    expect(mergeSaves(noDate, withDate)).toMatchObject({
      lastPlayedDate: '2026-12-19',
      streakCount: 2,
    });
    expect(mergeSaves(withDate, noDate)).toMatchObject({
      lastPlayedDate: '2026-12-19',
      streakCount: 2,
    });

    // Same date -> higher streakCount wins
    const tieA = makeSave({ lastPlayedDate: '2026-12-19', streakCount: 2 });
    const tieB = makeSave({ lastPlayedDate: '2026-12-19', streakCount: 4 });
    expect(mergeSaves(tieA, tieB)).toMatchObject({
      lastPlayedDate: '2026-12-19',
      streakCount: 4,
    });
  });

  it('does not mutate input SaveData objects', () => {
    const local = makeSave({ claimedChests: [3], badges: ['first_roundup'] });
    const cloud = makeSave({ claimedChests: [6], badges: ['speed_milker'] });

    const merged = mergeSaves(local, cloud);
    merged.claimedChests.push(9);
    merged.badges.push('corral_champion');

    expect(local.claimedChests).toEqual([3]);
    expect(local.badges).toEqual(['first_roundup']);
    expect(cloud.claimedChests).toEqual([6]);
    expect(cloud.badges).toEqual(['speed_milker']);
  });
});

describe('Supabase cloud sync offline-first fallback', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.doUnmock('../cloud/supabaseClient');
    vi.resetModules();
  });

  it('disables cloud when Supabase env vars are missing and falls back to local save', async () => {
    expect(isCloudEnabled()).toBe(false);
    expect(await fetchCloudSave('user-123')).toBeNull();
    await expect(pushCloudSave('user-123', makeSave())).resolves.toBe(false);

    const local = makeSave({ unlockedStage: 3, milkPints: 15 });
    const synced = await syncOnSignIn(local, 'user-123', 'Cowboy');
    expect(synced).toEqual({ save: local, synced: false });
  });

  it('returns boolean status from pushCloudSave on success, Supabase error, empty userId, or exception', async () => {
    const upsertMock = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: new Error('upsert failed') })
      .mockRejectedValueOnce(new Error('network crash'));

    vi.resetModules();
    vi.doMock('../cloud/supabaseClient', () => ({
      isCloudEnabled: () => true,
      supabase: {
        from: () => ({
          upsert: upsertMock,
        }),
      },
    }));

    const { pushCloudSave: pushOnline } = await import('../cloud/syncService');
    const save = makeSave({ milkPints: 25 });

    await expect(pushOnline('', save)).resolves.toBe(false);
    expect(upsertMock).not.toHaveBeenCalled();

    await expect(pushOnline('user-123', save, 'Rancher')).resolves.toBe(true);
    await expect(pushOnline('user-123', save, 'Rancher')).resolves.toBe(false);
    await expect(pushOnline('user-123', save, 'Rancher')).resolves.toBe(false);
  });

  it('fetches cloud save, merges with local, pushes merged, and persists locally on sign-in', async () => {
    const cloudSave = makeSave({
      unlockedStage: 5,
      clearedStages: [1, 2, 3, 4],
      milkPints: 50,
      upgrades: { wideLasso: 2, sleepyHay: 0, barnClock: 1, goldenUdders: 0 },
      claimedChests: [3],
      badges: ['first_roundup'],
    });
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: { save_data: cloudSave },
      error: null,
    });

    vi.resetModules();
    vi.doMock('../cloud/supabaseClient', () => ({
      isCloudEnabled: () => true,
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: maybeSingleMock,
            }),
          }),
          upsert: upsertMock,
        }),
      },
    }));

    const { syncOnSignIn: syncOnline } = await import('../cloud/syncService');
    const local = makeSave({
      unlockedStage: 3,
      clearedStages: [1, 2],
      milkPints: 20,
      upgrades: { wideLasso: 1, sleepyHay: 2, barnClock: 0, goldenUdders: 0 },
      claimedChests: [6],
      badges: ['speed_milker'],
    });

    const result = await syncOnline(local, 'user-123', 'Rancher');
    expect(result.synced).toBe(true);
    expect(result.save.unlockedStage).toBe(5);
    expect(result.save.milkPints).toBe(50);
    expect(result.save.upgrades).toEqual({
      wideLasso: 2,
      sleepyHay: 2,
      barnClock: 1,
      goldenUdders: 0,
    });
    expect(result.save.claimedChests).toEqual([3, 6]);
    expect(result.save.badges).toEqual(['speed_milker', 'first_roundup']);
    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(loadLocalSave()).toEqual(result.save);
  });

  it('returns { save: merged, synced: false } when push fails after cloud fetch succeeds', async () => {
    const cloudSave = makeSave({ unlockedStage: 4, milkPints: 40 });
    const upsertMock = vi.fn().mockResolvedValue({ error: new Error('push failed') });
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: { save_data: cloudSave },
      error: null,
    });

    vi.resetModules();
    vi.doMock('../cloud/supabaseClient', () => ({
      isCloudEnabled: () => true,
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: maybeSingleMock,
            }),
          }),
          upsert: upsertMock,
        }),
      },
    }));

    const { syncOnSignIn: syncPushFail } = await import('../cloud/syncService');
    const local = makeSave({ unlockedStage: 2, milkPints: 15, clearedStages: [1] });

    const result = await syncPushFail(local, 'user-123', 'Rancher');
    expect(result.synced).toBe(false);
    expect(result.save.unlockedStage).toBe(4);
    expect(result.save.milkPints).toBe(40);
    expect(result.save.clearedStages).toEqual([1]);
    expect(loadLocalSave()).toEqual(result.save);
  });

  it('uses getLatestSave callback to preserve concurrent local progress made during sign-in fetch', async () => {
    const cloudSave = makeSave({ unlockedStage: 2, milkPints: 10 });
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    let latestLocal = makeSave({ unlockedStage: 1, milkPints: 5 });

    const maybeSingleMock = vi.fn().mockImplementation(async () => {
      // Simulate player clearing stage 2 locally while cloud fetch is in flight
      latestLocal = makeSave({ unlockedStage: 3, clearedStages: [1, 2], milkPints: 35 });
      return { data: { save_data: cloudSave }, error: null };
    });

    vi.resetModules();
    vi.doMock('../cloud/supabaseClient', () => ({
      isCloudEnabled: () => true,
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: maybeSingleMock,
            }),
          }),
          upsert: upsertMock,
        }),
      },
    }));

    const { syncOnSignIn: syncConcurrent } = await import('../cloud/syncService');
    const result = await syncConcurrent(latestLocal, 'user-123', 'Rancher', () => latestLocal);
    expect(result.synced).toBe(true);
    expect(result.save.unlockedStage).toBe(3);
    expect(result.save.clearedStages).toEqual([1, 2]);
    expect(result.save.milkPints).toBe(35);
    expect(loadLocalSave()).toEqual(result.save);
  });

  it('returns local save without pushing when cloud fetch errors on sign-in', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: null,
      error: new Error('network down'),
    });

    vi.resetModules();
    vi.doMock('../cloud/supabaseClient', () => ({
      isCloudEnabled: () => true,
      supabase: {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: maybeSingleMock,
            }),
          }),
          upsert: upsertMock,
        }),
      },
    }));

    const { syncOnSignIn: syncWithError } = await import('../cloud/syncService');
    const local = makeSave({ unlockedStage: 4, milkPints: 30 });

    const result = await syncWithError(local, 'user-123', 'Rancher');
    expect(result).toEqual({ save: local, synced: false });
    expect(upsertMock).not.toHaveBeenCalled();
  });
});
