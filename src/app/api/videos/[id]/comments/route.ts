import { NextRequest, NextResponse } from "next/server";
import { requireRole, hasRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { takeToken } from "@/lib/http/rate-limit";
import { isMissingTable, isVideoId, validateComment, validateCommentBody } from "@/lib/comments/shared";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dynamic = "force-dynamic";

const NOT_READY = "Comments are being set up. Please try again later.";

/**
 * Tagged comments on one curated video.
 * GET  /api/videos/<id>/comments            { comments, canComment, available }
 * POST /api/videos/<id>/comments { tag, body }  add a comment (only people who saved the video's niche; staff always)
 * Reads go through video_comment_thread() (author names without opening the profiles table); writes use the
 * user's own session so the database rules apply.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isVideoId(id)) return NextResponse.json({ error: "Unknown video." }, { status: 400 });
  const db = await createClient();
  const [thread, can] = await Promise.all([
    db.rpc("video_comment_thread", { p_video: id }),
    db.rpc("can_comment_on_video", { p_video: id }),
  ]);
  if (thread.error) {
    if (isMissingTable(thread.error.message)) return NextResponse.json({ comments: [], canComment: false, available: false });
    console.error("[comments] thread:", thread.error.message);
    return NextResponse.json({ error: "Could not load comments." }, { status: 500 });
  }
  return NextResponse.json(
    { comments: thread.data || [], canComment: Boolean(can.data), available: true, isStaff: hasRole(gate.account.role, "curator") },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isVideoId(id)) return NextResponse.json({ error: "Unknown video." }, { status: 400 });
  if (!takeToken(`comment:${gate.account.userId}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "You have posted a lot of comments this hour. Please try again later." }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  // A reply (redesign Phase 3, migration 20) answers a top-level comment and has no tag
  const parentId = typeof body?.parent_id === "string" && UUID.test(body.parent_id) ? body.parent_id : null;
  const check = parentId ? validateCommentBody(body?.body) : validateComment(body?.tag, body?.body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const db = await createClient();
  // Spam guard: the same text twice on one video within 10 minutes is refused
  const { data: dup } = await db
    .from("video_comments")
    .select("id")
    .eq("video_id", id)
    .eq("user_id", gate.account.userId)
    .eq("body", check.body)
    .gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString())
    .limit(1);
  if (dup && dup.length) return NextResponse.json({ error: "You already posted this." }, { status: 409 });

  const row: Record<string, unknown> = { video_id: id, user_id: gate.account.userId, body: check.body };
  if (parentId) row.parent_id = parentId;
  else row.tag = (check as unknown as { tag: string }).tag;
  const { data, error } = await db.from("video_comments").insert(row).select("id").single();
  if (error) {
    if (parentId && /parent_id|column/i.test(error.message)) return NextResponse.json({ error: "Replies are being set up. Please try again later." }, { status: 503 });
    if (/no longer exists|another reply|same video/i.test(error.message)) return NextResponse.json({ error: error.message }, { status: 400 });
    if (isMissingTable(error.message)) return NextResponse.json({ error: NOT_READY }, { status: 503 });
    if (/row-level security|violates/i.test(error.message)) {
      return NextResponse.json({ error: "Add this niche to your niches to join the discussion." }, { status: 403 });
    }
    console.error("[comments] insert:", error.message);
    return NextResponse.json({ error: "Could not post. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ id: data.id });
}
