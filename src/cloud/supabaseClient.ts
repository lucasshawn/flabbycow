import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env?.VITE_SUPABASE_URL;
const rawAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY;

const supabaseUrl = typeof rawUrl === 'string' ? rawUrl.trim() : '';
const supabaseAnonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';

/**
 * Shared Supabase client when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
 * are configured; otherwise `null` for local-only guest mode.
 */
export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

/** Returns true when cloud auth and save sync are configured via env vars. */
export function isCloudEnabled(): boolean {
  return supabase !== null;
}
