import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isVideoId } from "@/lib/comments/shared";

export const dynamic = "force-dynamic";

/** GET /api/comments/counts?ids=a,b,c  visible comments per video (badges on the video cards). Max 100 ids. */
export async function GET(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const ids = (request.nextUrl.searchParams.get("ids") || "").split(",").filter(isVideoId).slice(0, 100);
  if (ids.length === 0) return NextResponse.json({ counts: {} });
  const db = await createClient();
  const { data, error } = await db.rpc("video_comment_counts", { p_videos: ids });
  if (error) return NextResponse.json({ counts: {}, available: false });
  const counts: Record<string, number> = {};
  for (const r of (data as { video_id: string; comments: number }[]) || []) counts[r.video_id] = r.comments;
  return NextResponse.json({ counts, available: true }, { headers: { "Cache-Control": "private, no-store" } });
}
