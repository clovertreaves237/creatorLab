import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { takeToken } from "@/lib/http/rate-limit";
import { getPlan } from "@/lib/payments/server";
import { paymentsEnabled } from "@/lib/payments/flag";
import { getNicheById } from "@/lib/constants/niches";
import { canUseVideo, getOrCreateInsight, loadVideoFacts } from "@/lib/analysis/insight-server";
import { generateDraft } from "@/lib/analysis/insight-core";
import { getAiSettings, textModels } from "@/lib/ai/config";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/video-draft?videoId=<id>&niche=<niche id>
 * An ORIGINAL script idea inspired by a video (hook, angle, beats, CTA), adapted to the user's niche.
 * Uses the cached analysis; if there is none yet it is generated first (shorter budget so both fit in 60 s).
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;

  const videoId = (request.nextUrl.searchParams.get("videoId") || "").slice(0, 64);
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(videoId)) return NextResponse.json({ error: "Unknown video." }, { status: 400 });

  const facts = await loadVideoFacts(videoId);
  if (!facts) return NextResponse.json({ error: "This video is not in CreatorLab." }, { status: 404 });
  // Payments paused: every video is open to every user (no plan lookup at all).
  if (paymentsEnabled()) {
    const { plan } = await getPlan(gate.account.userId, gate.account.role);
    if (!(await canUseVideo(plan, facts))) return NextResponse.json({ error: "Subscribe to draft from this video." }, { status: 403 });
  }

  if (!takeToken(`draft:${gate.account.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "You have drafted a lot this hour. Please try again a little later." }, { status: 429 });
  }

  const nicheParam = request.nextUrl.searchParams.get("niche") || facts.nicheId;
  const nicheName = getNicheById(nicheParam)?.name || facts.niche;
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "The drafting service is not configured." }, { status: 503 });

  try {
    const { insight, cached } = await getOrCreateInsight(facts, { budgetMs: 32_000 });
    const ai = await getAiSettings();
    const { draft, text } = await generateDraft(facts, insight, nicheName, apiKey, { baseUrl: ai.baseUrl, models: textModels(ai) });
    return NextResponse.json({
      text,
      draft,
      evidence: insight.evidence,
      analysisWasCached: cached,
      video: {
        id: facts.videoId,
        title: facts.title,
        channel: facts.channel,
        platform: facts.platform,
        thumbnailUrl: facts.thumbnailUrl,
        nicheId: facts.nicheId,
      },
    });
  } catch (err: any) {
    console.error("[video-draft]", String(err?.message || err).slice(0, 300));
    return NextResponse.json({ error: "The idea could not be drafted right now. Please try again." }, { status: 503 });
  }
}
