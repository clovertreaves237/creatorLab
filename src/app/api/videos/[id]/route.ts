import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getPlan } from "@/lib/payments/server";
import { paymentsEnabled } from "@/lib/payments/flag";
import { mapCreatorRows } from "@/lib/outliers/shape";
import { isVideoId } from "@/lib/comments/shared";

export const dynamic = "force-dynamic";

const selectFor = (learning: boolean) => `id, niche_id, platform, display_name, handle, profile_url, followers, followers_checked_on, criteria_checked, curated_by, curated_on,
  videos!inner ( video_id, platform, title, description_summary, published_at, duration_seconds, thumbnail_url, video_url,${learning ? " curator_note, track," : ""}
           video_snapshots ( views, likes, comments, snapshot_at ) )`;

async function readVideo(db: SupabaseClient, videoId: string) {
  const run = (learning: boolean) => db.from("creators").select(selectFor(learning)).eq("active", true).eq("videos.video_id", videoId).limit(1);
  const first = await run(true);
  if (first.error && /curator_note|track|column/i.test(first.error.message)) return run(false);
  return first;
}

/**
 * GET /api/videos/<video id>
 * One curated video, for shared links (/creators?niche=..&video=..): the video window opens on that exact video even
 * when it is not in the list the page has loaded, or the person who opens the link follows other niches.
 * Returns { video, creatorName, nicheId, platform }. Payments on + free plan: refused (locked videos never leave the
 * server), same rule as /api/outliers.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isVideoId(id)) return NextResponse.json({ error: "Unknown video." }, { status: 400 });

  if (paymentsEnabled() && gate.account.role === "user") {
    const { plan } = await getPlan(gate.account.userId, gate.account.role).catch(() => ({ plan: "free" as const }));
    if (plan === "free") return NextResponse.json({ error: "Subscribe to open this video." }, { status: 402 });
  }

  let result: { data: any[] | null; error: { message: string } | null } = { data: null, error: { message: "not run" } };
  try {
    result = await readVideo(createServiceClient(), id);
  } catch {}
  if (result.error) result = await readVideo(await createClient(), id);
  if (result.error) return NextResponse.json({ error: "Could not load this video." }, { status: 500 });

  const creator = mapCreatorRows(result.data || [])[0];
  const video = creator?.videos.find((v) => v.id === id);
  if (!creator || !video) return NextResponse.json({ error: "This video is no longer on CreatorLab." }, { status: 404 });
  return NextResponse.json(
    { video, creatorName: creator.display_name, nicheId: creator.niche_id, platform: creator.platform },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
