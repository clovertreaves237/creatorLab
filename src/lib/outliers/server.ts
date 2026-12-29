import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getPlan } from "@/lib/payments/server";
import { OPEN_PLAN, paymentsEnabled } from "@/lib/payments/flag";
import { rankCreators } from "@/lib/constants/creators";
import { lockOutliers, mapCreatorRows, type OutlierCard } from "@/lib/outliers/shape";

const selectFor = (learning: boolean) => `id, niche_id, platform, display_name, handle, profile_url, followers, followers_checked_on, criteria_checked, curated_by, curated_on,
  videos ( video_id, platform, title, description_summary, published_at, duration_seconds, thumbnail_url, video_url,${learning ? " curator_note, track," : ""}
           video_snapshots ( views, likes, comments, snapshot_at ) )`;

/** Reads a niche with the learning layer (migration 19); before that migration, without it (same cards, no notes). */
async function readNiche(db: SupabaseClient, nicheId: string) {
  const run = (learning: boolean) =>
    db.from("creators").select(selectFor(learning)).eq("niche_id", nicheId).eq("active", true).order("curated_on", { ascending: false });
  const first = await run(true);
  if (first.error && /curator_note|track|column/i.test(first.error.message)) return run(false);
  return first;
}

export interface NicheOutliers {
  plan: string;
  unlocked: boolean;
  youtube: OutlierCard[];
  tiktok: OutlierCard[];
  source: "service" | "session";
}

/**
 * The ranked outlier cards of one niche, filtered by plan on the server (used by GET /api/outliers and, for the first
 * page, by the feed page itself so cards arrive with the HTML). Payments paused: every card in full.
 * Reads with the service key, else the signed-in user's own access. null = the database could not be read.
 */
export async function loadNicheOutliers(account: { userId: string; role: string }, nicheId: string): Promise<NicheOutliers | null> {
  const planPromise: Promise<{ plan: string }> = paymentsEnabled()
    ? getPlan(account.userId, account.role).catch(() => ({ plan: "free" as const }))
    : Promise.resolve({ plan: OPEN_PLAN });

  let source: NicheOutliers["source"] = "service";
  let result: { data: any[] | null; error: { message: string } | null } = { data: null, error: { message: "not run" } };
  try {
    result = await readNiche(createServiceClient(), nicheId);
    if (result.error) console.error("[outliers] service read failed:", result.error.message);
  } catch (err: any) {
    console.error("[outliers] service client unavailable:", err?.message);
  }
  if (result.error) {
    source = "session";
    result = await readNiche(await createClient(), nicheId);
    if (result.error) console.error("[outliers] session read failed:", result.error.message);
  }
  if (result.error) return null;

  const { plan } = await planPromise;
  const unlocked = !paymentsEnabled() || plan !== "free";
  const all = mapCreatorRows(result.data || []);
  return {
    plan,
    unlocked,
    youtube: lockOutliers(rankCreators(all.filter((c) => c.platform === "youtube")), unlocked, "youtube"),
    tiktok: lockOutliers(rankCreators(all.filter((c) => c.platform === "tiktok")), unlocked, "tiktok"),
    source,
  };
}

/** One page of a platform's list (cursor = rank offset), the shape the feed caches. */
export function pageOf(list: OutlierCard[], cursor: number, limit: number, plan: string, unlocked: boolean) {
  const items = list.slice(cursor, cursor + limit);
  const next = cursor + items.length;
  return { plan, unlocked, items, total: list.length, nextCursor: next < list.length ? String(next) : null };
}
