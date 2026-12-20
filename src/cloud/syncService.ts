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

export interface SyncOnSignInResult {
  save: SaveData;
  synced: boolean;
}

/**
 * Upserts the player's save payload into `player_profiles`.
 * Returns `true` on success and `false` when cloud sync is disabled, userId is empty,
 * Supabase returns an error, or a network exception occurs.
 */
export async function pushCloudSave(
  userId: string,
  save: SaveData,
  displayName?: string | null
): Promise<boolean> {
  if (!supabase || !userId) {
    return false;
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

    const { error } = await supabase
      .from(PLAYER_PROFILES_TABLE)
      .upsert(payload, { onConflict: 'user_id' });
    return !error;
  } catch {
    // Offline-first fallback: localStorage remains authoritative until next online sync.
    return false;
  }
}

/**
 * Synchronizes local and cloud saves on sign-in: fetches cloud progress, merges safely
 * with the latest local progress, persists locally, pushes the merged save back to Supabase,
 * and returns `{ save, synced }`. Falls back to local save with `synced: false` if offline
 * or cloud fetch/push fails.
 */
export async function syncOnSignIn(
  localSave: SaveData,
  userId: string,
  displayName?: string | null,
  getLatestSave?: () => SaveData
): Promise<SyncOnSignInResult> {
  const resolveLocalSave = (): SaveData => (getLatestSave ? getLatestSave() : localSave);

  if (!supabase || !userId) {
    return { save: resolveLocalSave(), synced: false };
  }

  try {
    const fetchResult = await tryFetchCloudSave(userId);
    if (!fetchResult.ok) {
      return { save: resolveLocalSave(), synced: false };
    }

    const latestLocal = resolveLocalSave();
    const merged = fetchResult.save ? mergeSaves(latestLocal, fetchResult.save) : latestLocal;
    saveLocalSave(merged);
    const pushOk = await pushCloudSave(userId, merged, displayName);
    return { save: merged, synced: pushOk };
  } catch {
    return { save: resolveLocalSave(), synced: false };
  }
}
