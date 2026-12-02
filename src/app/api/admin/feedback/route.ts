import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * Admin: feedback inbox (Phase 5).
 * GET  /api/admin/feedback?status=new&kind=all   list + counts + help-topic votes
 * POST /api/admin/feedback { id, status, reply? }  set status / reply (reply -> user's bell, via respond_feedback)
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const params = request.nextUrl.searchParams;
  const status = params.get("status") || "new";
  const kind = params.get("kind") || "all";
  const db = await createClient();
  let q = db
    .from("feedback")
    .select("id, kind, message, rating, page, context, status, admin_reply, replied_at, created_at, author:profiles!feedback_user_id_fkey(display_name, username)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (["new", "in_progress", "resolved", "closed"].includes(status)) q = q.eq("status", status);
  if (["bug", "idea", "question", "praise", "article", "script"].includes(kind)) q = q.eq("kind", kind);
  else q = q.in("kind", ["bug", "idea", "question", "praise", "script"]);
  const [list, all] = await Promise.all([q, db.from("feedback").select("kind, status, rating, context").limit(5000)]);
  if (list.error) {
    const missing = /feedback|does not exist|schema cache/i.test(list.error.message);
    return NextResponse.json(
      { error: missing ? "Feedback is not set up yet: apply supabase/migrations/20261206000001_help_feedback.sql." : "Could not load feedback." },
      { status: missing ? 503 : 500 }
    );
  }
  const rows = (all.data as any[]) || [];
  const counts: Record<string, number> = {};
  const articles: Record<string, { yes: number; no: number }> = {};
  const scriptReasons: Record<string, number> = {};
  let ratingSum = 0;
  let ratingN = 0;
  for (const r of rows) {
    if (r.kind !== "article") counts[r.status] = (counts[r.status] || 0) + 1;
    if (r.rating) {
      ratingSum += r.rating;
      ratingN++;
    }
    if (r.kind === "article" && r.context?.article) {
      const a = (articles[r.context.article] ||= { yes: 0, no: 0 });
      if (r.context.helpful) a.yes++;
      else a.no++;
    }
    if (r.kind === "script") for (const reason of r.context?.reasons || []) scriptReasons[reason] = (scriptReasons[reason] || 0) + 1;
  }
  return NextResponse.json({
    feedback: list.data || [],
    counts,
    averageRating: ratingN ? Math.round((ratingSum / ratingN) * 10) / 10 : null,
    ratings: ratingN,
    articles,
    scriptReasons,
  });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (!isUuid(body?.id) || !["new", "in_progress", "resolved", "closed"].includes(body?.status)) {
    return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  }
  const db = await createClient();
  const { error } = await db.rpc("respond_feedback", {
    p_id: body.id,
    p_status: body.status,
    p_reply: typeof body.reply === "string" ? body.reply.slice(0, 1000) : null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ saved: true });
}
