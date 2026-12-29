import { NextRequest, NextResponse } from "next/server";
import { requireRole, hasRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { takeToken } from "@/lib/http/rate-limit";
import { isMissingTable, isReportReason, validateCommentBody } from "@/lib/comments/shared";

export const dynamic = "force-dynamic";
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * One comment.
 * DELETE /api/comments/<id>                            the author or staff delete it
 * POST   /api/comments/<id> { action: "report", reason }  report someone else's comment (once per person)
 * POST   /api/comments/<id> { action: "hide" | "show", reason? }  curators and admins (logged in the audit log)
 */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Unknown comment." }, { status: 400 });
  const db = await createClient();
  const { data, error } = await db.from("video_comments").delete().eq("id", id).select("id");
  if (error) {
    if (isMissingTable(error.message)) return NextResponse.json({ error: "Comments are being set up." }, { status: 503 });
    return NextResponse.json({ error: "Could not delete. Please try again." }, { status: 500 });
  }
  if (!data?.length) return NextResponse.json({ error: "You can only delete your own comments." }, { status: 403 });
  return NextResponse.json({ deleted: true });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Unknown comment." }, { status: 400 });
  const body = await request.json().catch(() => ({}));
  const db = await createClient();

  if (body?.action === "report") {
    if (!isReportReason(body.reason)) return NextResponse.json({ error: "Pick a reason." }, { status: 400 });
    if (!takeToken(`comment-report:${gate.account.userId}`, 20, 60 * 60 * 1000)) {
      return NextResponse.json({ error: "Too many reports this hour. Please try again later." }, { status: 429 });
    }
    const { error } = await db.from("video_comment_reports").insert({ comment_id: id, reporter_id: gate.account.userId, reason: body.reason });
    if (error) {
      if (/duplicate|unique/i.test(error.message)) return NextResponse.json({ reported: true });
      if (isMissingTable(error.message)) return NextResponse.json({ error: "Comments are being set up." }, { status: 503 });
      if (/row-level security|violates/i.test(error.message)) return NextResponse.json({ error: "You cannot report your own comment." }, { status: 403 });
      return NextResponse.json({ error: "Could not send the report. Please try again." }, { status: 500 });
    }
    return NextResponse.json({ reported: true });
  }

  if (body?.action === "hide" || body?.action === "show") {
    if (!hasRole(gate.account.role, "curator")) return NextResponse.json({ error: "Only curators and admins can do this." }, { status: 403 });
    const reason = typeof body.reason === "string" ? body.reason.slice(0, 200) : null;
    const { error } = await db.rpc("moderate_video_comment", { p_id: id, p_hide: body.action === "hide", p_reason: reason });
    if (error) return NextResponse.json({ error: error.message || "Could not save." }, { status: 500 });
    return NextResponse.json({ hidden: body.action === "hide" });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

/** PATCH /api/comments/<id> { body }  the author edits the text (migration 20); the thread shows "edited". */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Unknown comment." }, { status: 400 });
  if (!takeToken(`comment-edit:${gate.account.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many edits this hour. Please try again later." }, { status: 429 });
  }
  const payload = await request.json().catch(() => ({}));
  const check = validateCommentBody(payload?.body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  const db = await createClient();
  const { error } = await db.rpc("edit_video_comment", { p_id: id, p_body: check.body });
  if (error) {
    if (/edit_video_comment|could not find the function|schema cache/i.test(error.message)) return NextResponse.json({ error: "Editing is being set up. Please try again later." }, { status: 503 });
    if (/only edit your own/i.test(error.message)) return NextResponse.json({ error: "You can only edit your own comments." }, { status: 403 });
    return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ edited: true });
}
