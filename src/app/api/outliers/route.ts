import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { getNicheById } from "@/lib/constants/niches";
import { loadNicheOutliers, pageOf } from "@/lib/outliers/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/outliers?niche=<id>
 * Ranked curated creators for one niche (logic in src/lib/outliers/server.ts, shared with the feed page).
 * Payments paused (PAYMENTS_ENABLED off, the default): every user gets every card in full. No plan is read.
 * Payments on: filtered on the SERVER by plan:
 *   paid plans, curators, admins -> every card in full
 *   free plan                    -> the #1 card per platform in full, the rest as placeholders (rank only)
 * Locked creators and videos are never sent to the browser.
 *
 * Pagination: ?platform=youtube|tiktok&cursor=&limit= returns { items, total, nextCursor } (one page);
 * without it, both full lists (unchanged response).
 *
 * Reads with the service key; if that is missing or fails, falls back to the signed-in user's own access
 * (database rules) so the page never goes blank. The source is in X-Outliers-Source.
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;

  const nicheId = request.nextUrl.searchParams.get("niche") || "";
  if (!getNicheById(nicheId)) return NextResponse.json({ error: "Unknown niche." }, { status: 400 });

  const data = await loadNicheOutliers(gate.account, nicheId);
  if (!data) return NextResponse.json({ error: "Could not load creators." }, { status: 500, headers: { "X-Outliers-Source": "none" } });
  const { plan, unlocked, youtube, tiktok, source } = data;
  const headers = { "Cache-Control": "private, no-store", "X-Outliers-Source": source };

  // Cursor pagination per platform (?platform=youtube|tiktok&cursor=<rank offset>&limit=12).
  // Ranking and plan locking are applied to the whole niche first, so pages are just slices of the same list.
  const platform = request.nextUrl.searchParams.get("platform");
  if (platform === "youtube" || platform === "tiktok") {
    const list = platform === "youtube" ? youtube : tiktok;
    const cursor = Math.max(0, Number.parseInt(request.nextUrl.searchParams.get("cursor") || "0", 10) || 0);
    const limit = Math.min(48, Math.max(1, Number.parseInt(request.nextUrl.searchParams.get("limit") || "12", 10) || 12));
    return NextResponse.json(pageOf(list, cursor, limit, plan, unlocked), { headers });
  }

  return NextResponse.json({ plan, unlocked, youtube, tiktok }, { headers });
}
