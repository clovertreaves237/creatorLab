import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isMissingTable } from "@/lib/comments/shared";

export const dynamic = "force-dynamic";

/**
 * Admin: video comments moderation.
 * GET /api/admin/comments?view=reported|hidden|recent
 *   reported: visible comments with at least one report, most reported first
 *   hidden:   comments staff hid
 *   recent:   the latest 100 comments
 * Hiding / showing goes through POST /api/comments/<id> { action } (curators can do it from the video window too).
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const view = request.nextUrl.searchParams.get("view") || "reported";
  const db = await createClient();
  let q = db
    .from("video_comments")
    .select(
      "id, video_id, tag, body, created_at, hidden_at, hidden_reason, author:profiles!video_comments_user_id_fkey(display_name, username), video:videos(title), reports:video_comment_reports(reason)"
    )
    .order("created_at", { ascending: false })
    .limit(view === "reported" ? 300 : 100);
  if (view === "hidden") q = q.not("hidden_at", "is", null);
  else if (view === "reported") q = q.is("hidden_at", null);
  const [list, total] = await Promise.all([q, db.from("video_comments").select("id", { count: "exact", head: true })]);
  if (list.error) {
    const missing = isMissingTable(list.error.message);
    return NextResponse.json(
      { error: missing ? "Comments are not set up yet: apply supabase/migrations/20261211000001_video_comments.sql." : "Could not load comments." },
      { status: missing ? 503 : 500 }
    );
  }
  let rows = (list.data as any[]) || [];
  if (view === "reported") rows = rows.filter((r) => (r.reports || []).length > 0).sort((a, b) => b.reports.length - a.reports.length);
  return NextResponse.json({ comments: rows.slice(0, 100), total: total.count ?? 0 });
}
