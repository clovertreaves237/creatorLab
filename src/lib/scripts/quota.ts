import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasRole } from "@/lib/auth/roles";
import { paymentsEnabled } from "@/lib/payments/flag";
import { getOpenAllowance, reserveOpenSlot, releaseScriptSlot } from "@/lib/scripts/limits";

/**
 * One place that decides whether a user may write a script now, and records the request atomically.
 * Payments paused (default): the fair-use daily limit (src/lib/scripts/limits.ts).
 * Payments on: the paid-plan limits (src/lib/payments/server.ts), loaded only on that path.
 * Fails closed: if the limit cannot be checked, no script is written.
 */
export type QuotaResult =
  | { ok: true; requestId: string | null }
  | { ok: false; status: 429 | 503; error: string; code?: string; nextAt?: string | null; limit?: number | null };

const UNAVAILABLE: QuotaResult = { ok: false, status: 503, error: "We couldn't check your script limit right now. Please try again in a moment." };

export async function reserveScriptQuota(
  db: SupabaseClient,
  account: { userId: string; role: string | null | undefined },
  nicheId: string,
  topic: string
): Promise<QuotaResult> {
  if (!paymentsEnabled()) {
    const open = await getOpenAllowance(db, account.userId, account.role).catch(() => null);
    if (!open) return UNAVAILABLE;
    if (open.blocked) return { ok: false, status: 429, error: open.blocked.message, code: open.blocked.code, nextAt: open.blocked.nextAt, limit: open.limit };
    const slot = await reserveOpenSlot(db, open, nicheId, topic);
    if (slot.ok) return { ok: true, requestId: slot.requestId };
    if (slot.unavailable) return UNAVAILABLE;
    const fresh = await getOpenAllowance(db, account.userId, account.role).catch(() => null);
    return {
      ok: false,
      status: 429,
      error: fresh?.blocked?.message || "You have reached today's script limit.",
      code: "DAILY_LIMIT_REACHED",
      nextAt: fresh?.blocked?.nextAt ?? null,
      limit: open.limit,
    };
  }

  // Payments on: same rules as /api/scripts/generate
  const { getAllowance, reserveScriptSlot, settlePendingPayments } = await import("@/lib/payments/server");
  const isAdmin = hasRole(account.role, "admin");
  let allowance: Awaited<ReturnType<typeof getAllowance>> | null = null;
  const blocked = (a: typeof allowance): QuotaResult => ({
    ok: false,
    status: 429,
    error: a?.blocked?.message || "You have reached your script limit for now.",
    code: a?.blocked?.code || "FREE_LIMIT_REACHED",
    nextAt: a?.blocked?.nextAt ?? null,
    limit: a ? (a.plan === "free" ? a.free.limit : a.dailyLimit) : null,
  });
  if (!isAdmin) {
    allowance = await getAllowance(account.userId, account.role).catch(() => null);
    if (!allowance) return UNAVAILABLE;
    if (allowance.blocked && allowance.plan === "free" && (await settlePendingPayments(account.userId)) > 0) {
      allowance = await getAllowance(account.userId, account.role).catch(() => null);
    }
    if (allowance?.blocked) return blocked(allowance);
  }
  const slot = await reserveScriptSlot(db, allowance, isAdmin, nicheId, topic);
  if (slot.ok) return { ok: true, requestId: slot.requestId };
  if ("unavailable" in slot && slot.unavailable) return UNAVAILABLE;
  const fresh = await getAllowance(account.userId, account.role).catch(() => null);
  return blocked(fresh?.blocked ? fresh : allowance);
}

/** Records the request when the atomic database function is not installed (it records it itself otherwise). */
export async function recordRequestIfNeeded(db: SupabaseClient, requestId: string | null, userId: string, nicheId: string, topic: string) {
  if (requestId) return;
  const { error } = await db.from("script_requests").insert({ user_id: userId, niche_id: nicheId, topic: topic.slice(0, 300) });
  if (error) console.error("[scripts] script_requests insert failed:", error.message);
}

export { releaseScriptSlot };
