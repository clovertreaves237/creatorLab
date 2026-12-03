import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { rankCreators } from "@/lib/constants/creators";
import { getNicheById } from "@/lib/constants/niches";
import { mapCreatorRows, FREE_OUTLIERS_PER_VIEW } from "@/lib/outliers/shape";
import { paymentsEnabled } from "@/lib/payments/flag";
import { summarizeDescription } from "@/lib/analysis/engine";
import { PROMPT_VERSION, generateInsight, insightSimilarity, type InsightInput, type VideoInsight } from "./insight-core";
import { analysisModels, getAiSettings } from "@/lib/ai/config";

async function db(): Promise<SupabaseClient> {
  try {
    return createServiceClient();
  } catch {
    return await createClient(); // service key missing: the user's own access (database rules)
  }
}

export interface VideoFacts extends InsightInput {
  creatorId: string;
  nicheId: string;
}

/** Everything known about a stored video, plus the channel's typical views from CreatorLab's own data. */
export async function loadVideoFacts(videoId: string): Promise<VideoFacts | null> {
  const client = await db();
  const { data: v } = await client
    .from("videos")
    .select("video_id, platform, title, description_summary, published_at, duration_seconds, thumbnail_url, video_url, creator_id, creators(display_name, niche_id, active), video_snapshots(views, likes, comments, snapshot_at)")
    .eq("video_id", videoId)
    .maybeSingle();
  if (!v) return null;
  const row: any = v;
  const creator = Array.isArray(row.creators) ? row.creators[0] : row.creators;
  if (!creator || creator.active === false) return null;
  const snap = [...(row.video_snapshots || [])].sort((a: any, b: any) => String(b.snapshot_at).localeCompare(String(a.snapshot_at)))[0] || {};

  // Channel typical: median latest views of the creator's OTHER stored videos (only when there are 2+)
  let channelTypical: InsightInput["channelTypical"] = null;
  const { data: siblings } = await client.from("videos").select("video_id, video_snapshots(views, snapshot_at)").eq("creator_id", row.creator_id).neq("video_id", videoId);
  const views = ((siblings as any[]) || [])
    .map((s) => [...(s.video_snapshots || [])].sort((a: any, b: any) => String(b.snapshot_at).localeCompare(String(a.snapshot_at)))[0]?.views)
    .filter((x) => typeof x === "number")
    .sort((a, b) => a - b);
  if (views.length >= 2) channelTypical = { videos: views.length, medianViews: views[Math.floor(views.length / 2)] };

  return {
    videoId: row.video_id,
    platform: row.platform,
    title: row.title || "",
    description: summarizeDescription(row.description_summary || "", row.platform),
    channel: creator.display_name || "",
    niche: getNicheById(creator.niche_id)?.name || creator.niche_id,
    nicheId: creator.niche_id,
    creatorId: row.creator_id,
    durationSeconds: row.duration_seconds || 0,
    publishedAt: row.published_at,
    views: snap.views ?? null,
    likes: snap.likes ?? null,
    comments: snap.comments ?? null,
    thumbnailUrl: row.thumbnail_url || (row.platform === "youtube" ? `https://i.ytimg.com/vi/${row.video_id}/hqdefault.jpg` : null),
    videoUrl: row.video_url || null,
    channelTypical,
  };
}

/**
 * Same rule as the Creators page: free plan only reaches the #1 creator per niche + platform.
 * Payments paused (PAYMENTS_ENABLED off): every video is open to everyone.
 */
export async function canUseVideo(plan: string, facts: VideoFacts): Promise<boolean> {
  if (!paymentsEnabled() || plan !== "free") return true;
  const client = await db();
  const { data } = await client
    .from("creators")
    .select("id, niche_id, platform, display_name, handle, profile_url, followers, curated_on, videos(video_id, platform, published_at, duration_seconds, video_snapshots(views, likes, comments, snapshot_at))")
    .eq("niche_id", facts.nicheId)
    .eq("platform", facts.platform)
    .eq("active", true);
  const ranked = rankCreators(mapCreatorRows((data as any[]) || []));
  return ranked.slice(0, FREE_OUTLIERS_PER_VIEW).some((c) => c.id === facts.creatorId);
}

export interface CachedInsight {
  insight: VideoInsight;
  cached: boolean;
  generatedAt: string;
}

/**
 * Cached analysis for a video; generated once (and again only when asked, or when PROMPT_VERSION changes).
 * Works without the cache table (migration 9 not applied yet): it then generates every time.
 */
export async function getOrCreateInsight(facts: VideoFacts, opts: { regenerate?: boolean; budgetMs?: number } = {}): Promise<CachedInsight> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  let store: SupabaseClient | null = null;
  try {
    store = createServiceClient();
  } catch {
    store = null;
  }

  if (store && !opts.regenerate) {
    const { data } = await store.from("video_analyses").select("analysis, prompt_version, updated_at").eq("video_id", facts.videoId).maybeSingle();
    if (data && data.prompt_version === PROMPT_VERSION && data.analysis) {
      return { insight: data.analysis as VideoInsight, cached: true, generatedAt: String(data.updated_at) };
    }
  }
  if (!apiKey) throw new Error("The analysis service is not configured.");

  const ai = await getAiSettings();
  const { insight, model, evidenceHash } = await generateInsight(facts, apiKey, opts.budgetMs, { baseUrl: ai.baseUrl, models: analysisModels(ai) });
  const now = new Date().toISOString();

  if (store) {
    // Quality check: a near-identical analysis for a different video means something went generic
    const { data: others } = await store.from("video_analyses").select("video_id, analysis").neq("video_id", facts.videoId).order("updated_at", { ascending: false }).limit(25);
    for (const o of (others as any[]) || []) {
      const sim = insightSimilarity(insight, o.analysis as VideoInsight);
      if (sim > 0.8) console.warn(`[analysis] near-identical analyses (similarity ${sim.toFixed(2)}): ${facts.videoId} vs ${o.video_id}`);
    }
    const { error } = await store.from("video_analyses").upsert({
      video_id: facts.videoId,
      prompt_version: PROMPT_VERSION,
      evidence_source: insight.evidence,
      evidence_hash: evidenceHash,
      analysis: insight,
      model,
      updated_at: now,
    });
    if (error) console.warn("[analysis] not cached (apply migration 9?):", error.message);
  }
  return { insight, cached: false, generatedAt: now };
}
