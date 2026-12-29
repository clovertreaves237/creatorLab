import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { mapCreatorRows } from "@/lib/outliers/shape";
import type { VideoData } from "@/lib/constants/creators";

const selectFor = (learning: boolean) => `id, niche_id, platform, display_name, handle, profile_url, followers, followers_checked_on, criteria_checked, curated_by, curated_on,
  videos!inner ( video_id, platform, title, description_summary, published_at, duration_seconds, thumbnail_url, video_url,${learning ? " curator_note, track," : ""}
           video_snapshots ( views, likes, comments, snapshot_at ) )`;

async function readVideo(db: SupabaseClient, videoId: string) {
  const run = (learning: boolean) => db.from("creators").select(selectFor(learning)).eq("active", true).eq("videos.video_id", videoId).limit(1);
  const first = await run(true);
  if (first.error && /curator_note|track|column/i.test(first.error.message)) return run(false);
  return first;
}

export interface OneVideo {
  video: VideoData;
  creatorName: string;
  nicheId: string;
  platform: "youtube" | "tiktok";
}

/**
 * One curated video by id, read on the server (service key, else the visitor's own access).
 * Used by GET /api/videos/<id> and by the public shared-video page /niches/<niche>/v/<id>.
 * null = no such active video (or the database could not be read).
 */
export async function getVideoById(videoId: string): Promise<OneVideo | null> {
  let result: { data: any[] | null; error: { message: string } | null } = { data: null, error: { message: "not run" } };
  try {
    result = await readVideo(createServiceClient(), videoId);
  } catch {}
  if (result.error) result = await readVideo(await createClient(), videoId);
  if (result.error) return null;
  const creator = mapCreatorRows(result.data || [])[0];
  const video = creator?.videos.find((v) => v.id === videoId);
  if (!creator || !video) return null;
  return { video, creatorName: creator.display_name, nicheId: creator.niche_id, platform: creator.platform };
}
