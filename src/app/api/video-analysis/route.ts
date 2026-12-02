import { NextRequest, NextResponse } from "next/server";
import { requireRole, hasRole } from "@/lib/auth/roles";
import { takeToken } from "@/lib/http/rate-limit";
import { getPlan } from "@/lib/payments/server";
import { paymentsEnabled } from "@/lib/payments/flag";
import { canUseVideo, getOrCreateInsight, loadVideoFacts } from "@/lib/analysis/insight-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/video-analysis { videoId, regenerate? }
 * "Why this worked" built from the video's real content (YouTube: the video itself; TikTok: metadata only,
 * labeled limited). Cached per video. Only the video id comes from the browser; every fact is loaded here.
 * Only curators/admins can force a regeneration.
 */
export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;

  const body = await request.json().catch(() => ({}));
  const videoId = typeof body?.videoId === "string" ? body.videoId.slice(0, 64) : "";
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(videoId)) return NextResponse.json({ error: "Unknown video." }, { status: 400 });
  const regenerate = body?.regenerate === true && hasRole(gate.account.role, "curator");

  const facts = await loadVideoFacts(videoId);
  if (!facts) return NextResponse.json({ error: "This video is not in CreatorLab." }, { status: 404 });
  // Payments paused: every video is open to every user (no plan lookup at all).
  if (paymentsEnabled()) {
    const { plan } = await getPlan(gate.account.userId, gate.account.role);
    if (!(await canUseVideo(plan, facts))) return NextResponse.json({ error: "Subscribe to analyse this video." }, { status: 403 });
  }

  if (!takeToken(`analysis:${gate.account.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "You have run a lot of analyses this hour. Please try again a little later." }, { status: 429 });
  }

  try {
    const result = await getOrCreateInsight(facts, { regenerate });
    return NextResponse.json({ videoId, title: facts.title, canRegenerate: hasRole(gate.account.role, "curator"), ...result });
  } catch (err: any) {
    console.error("[video-analysis]", String(err?.message || err).slice(0, 300));
    return NextResponse.json({ error: "The analysis could not be generated right now. Please try again." }, { status: 503 });
  }
}
