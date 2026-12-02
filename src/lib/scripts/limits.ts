import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasRole } from "@/lib/auth/roles";

/**
 * Fair-use script limit while payments are paused (PAYMENTS_ENABLED off).
 * This is NOT a paid-plan limit: it is the same for every user and only protects the Gemini quota.
 *
 *   app_settings.open_daily_script_limit  (admin portal -> Settings), default 20, 0 = no cap
 *   counted per UTC calendar day from script_requests (users cannot delete those rows)
 *   admins are never limited
 *
 * The atomic check reuses the reserve_script_slot / release_script_slot database functions (migration 7).
 */
export const OPEN_LIMIT_KEY = "open_daily_script_limit";
export const DEFAULT_OPEN_DAILY_LIMIT = 20;
export const MAX_OPEN_DAILY_LIMIT = 1000;

export function isValidOpenLimit(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_OPEN_DAILY_LIMIT;
}

/** Start of the current UTC day (the limit resets at 00:00 UTC). */
export function startOfUtcDay(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function loadOpenDailyLimit(db: SupabaseClient): Promise<number> {
  try {
    const { data } = await db.from("app_settings").select("value").eq("key", OPEN_LIMIT_KEY).maybeSingle();
    const raw = data?.value;
    const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
    return isValidOpenLimit(n) ? n : DEFAULT_OPEN_DAILY_LIMIT;
  } catch {
    return DEFAULT_OPEN_DAILY_LIMIT;
  }
}

export interface OpenAllowance {
  limit: number; // 0 = no cap
  usedToday: number;
  unlimited: boolean;
  blocked: null | { code: "DAILY_LIMIT_REACHED"; message: string; nextAt: string };
}

export async function getOpenAllowance(db: SupabaseClient, userId: string, role: string | null | undefined): Promise<OpenAllowance> {
  const since = startOfUtcDay();
  const limit = await loadOpenDailyLimit(db);
  const unlimited = hasRole(role, "admin") || limit === 0;
  const { count } = await db
    .from("script_requests")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since.toISOString());
  const usedToday = count ?? 0;
  const blocked =
    !unlimited && usedToday >= limit
      ? {
          code: "DAILY_LIMIT_REACHED" as const,
          message: `You have written all ${limit} scripts for today. Your limit resets at midnight (UTC).`,
          nextAt: new Date(since.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        }
      : null;
  return { limit: unlimited ? 0 : limit, usedToday, unlimited, blocked };
}

/**
 * Atomically counts today's requests and records this one. Two tabs cannot both pass the limit.
 * Same fallbacks as the paid-plan version: a missing function (migration 7 not applied) keeps the
 * non-atomic check already done; any other database error fails closed.
 */
export async function reserveOpenSlot(
  db: SupabaseClient,
  allowance: OpenAllowance,
  nicheId: string,
  topic: string
): Promise<{ ok: true; requestId: string | null } | { ok: false; unavailable?: boolean }> {
  const { data, error } = await db.rpc("reserve_script_slot", {
    p_niche: nicheId,
    p_topic: topic,
    p_limit: allowance.unlimited ? 0 : allowance.limit,
    p_since: startOfUtcDay().toISOString(),
  });
  if (error) {
    const missing = error.code === "PGRST202" || error.code === "42883" || /could not find the function|does not exist/i.test(error.message);
    if (missing) {
      console.warn("[scripts] atomic limit unavailable (apply migration 7):", error.message);
      return { ok: true, requestId: null };
    }
    console.error("[scripts] limit check failed:", error.message);
    return { ok: false, unavailable: true };
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.allowed) return { ok: false };
  return { ok: true, requestId: row.request_id ?? null };
}

/** Gives a reserved slot back after a failed generation (works for both open and paid limits). */
export async function releaseScriptSlot(db: SupabaseClient, requestId: string | null) {
  if (!requestId) return;
  const { error } = await db.rpc("release_script_slot", { p_request_id: requestId });
  if (error) console.warn("[scripts] could not release slot:", error.message);
}
