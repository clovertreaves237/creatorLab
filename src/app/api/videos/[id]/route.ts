import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { getPlan } from "@/lib/payments/server";
import { paymentsEnabled } from "@/lib/payments/flag";
import { isVideoId } from "@/lib/comments/shared";
import { getVideoById } from "@/lib/videos/public";

export const dynamic = "force-dynamic";

/**
 * GET /api/videos/<video id>
 * One curated video, for shared links: the video window opens on that exact video even when it is not in the list
 * the page has loaded, or the person who opens the link follows other niches.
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

  const one = await getVideoById(id);
  if (!one) return NextResponse.json({ error: "This video is no longer on CreatorLab." }, { status: 404 });
  return NextResponse.json(one, { headers: { "Cache-Control": "private, no-store" } });
}
