import "server-only";
import { createClient } from "@supabase/supabase-js";
import { AI_DEFAULTS, resolveAiSettings, type AiSettings } from "./settings";

export * from "./settings";

/**
 * The AI address and models currently in use (admin portal > AI model, migration 17).
 * Read with a plain anon client through ai_settings() (the values are not secret), cached for 60 seconds, so a change
 * in the admin portal reaches every server within a minute. Any problem -> the defaults in settings.ts.
 */
const TTL_MS = 60_000;
let cache: { value: AiSettings; at: number } | null = null;

export async function getAiSettings(): Promise<AiSettings> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  let value = AI_DEFAULTS;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && anon) {
      const db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await db.rpc("ai_settings");
      if (!error) value = resolveAiSettings(data as Record<string, unknown>);
    }
  } catch {
    value = AI_DEFAULTS;
  }
  cache = { value, at: Date.now() };
  return value;
}

/** After an admin saves: use the new values on this server straight away. */
export function clearAiSettingsCache() {
  cache = null;
}
