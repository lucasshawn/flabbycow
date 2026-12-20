import { mergeSaves, normalizeSave, saveLocalSave } from '../state/storage';
import type { SaveData } from '../state/types';
import { supabase } from './supabaseClient';

const PLAYER_PROFILES_TABLE = 'player_profiles';

interface FetchCloudResult {
  ok: boolean;
  save: SaveData | null;
}

async function tryFetchCloudSave(userId: string): Promise<FetchCloudResult> {
  if (!supabase || !userId) {
    return { ok: false, save: null };
  }

  try {
    const { data, error } = await supabase
      .from(PLAYER_PROFILES_TABLE)
      .select('save_data')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      return { ok: false, save: null };
    }

    if (!data || !data.save_data) {
      return { ok: true, save: null };
    }

    return { ok: true, save: normalizeSave(data.save_data) };
  } catch {
    return { ok: false, save: null };
  }
}

/**
 * Fetches the player's cloud save from `player_profiles`.
 * Returns `null` when cloud sync is disabled, no profile exists, or a network error occurs.
 */
export async function fetchCloudSave(userId: string): Promise<SaveData | null> {
  const result = await tryFetchCloudSave(userId);
  return result.save;
}

/**
 * Upserts the player's save payload into `player_profiles`.
 * Silently degrades on offline/network failure so local gameplay never blocks.
 */
export async function pushCloudSave(
  userId: string,
  save: SaveData,
  displayName?: string | null
): Promise<void> {
  if (!supabase || !userId) {
    return;
  }

  try {
    const payload: {
      user_id: string;
      save_data: SaveData;
      updated_at: string;
      display_name?: string | null;
    } = {
      user_id: userId,
      save_data: save,
      updated_at: new Date().toISOString(),
    };

    if (displayName !== undefined) {
      payload.display_name = displayName;
    }

    await supabase.from(PLAYER_PROFILES_TABLE).upsert(payload, { onConflict: 'user_id' });
  } catch {
    // Offline-first fallback: localStorage remains authoritative until next online sync.
  }
}

/**
 * Synchronizes local and cloud saves on sign-in: fetches cloud progress, merges safely
 * with local progress, pushes the merged save back to Supabase, persists locally, and
 * returns the merged save. Falls back to `localSave` if offline or cloud is disabled.
 */
export async function syncOnSignIn(
  localSave: SaveData,
  userId: string,
  displayName?: string | null
): Promise<SaveData> {
  if (!supabase || !userId) {
    return localSave;
  }

  try {
    const fetchResult = await tryFetchCloudSave(userId);
    if (!fetchResult.ok) {
      return localSave;
    }

    const merged = fetchResult.save ? mergeSaves(localSave, fetchResult.save) : localSave;
    await pushCloudSave(userId, merged, displayName);
    saveLocalSave(merged);
    return merged;
  } catch {
    return localSave;
  }
}
