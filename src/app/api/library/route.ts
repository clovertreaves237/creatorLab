import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { takeToken } from "@/lib/http/rate-limit";
import { isVideoId } from "@/lib/comments/shared";

export const dynamic = "force-dynamic";
const missing = (m?: string) => /saved_videos|watched_videos|does not exist|schema cache/i.test(m || "");

/**
 * The user's own library (redesign Phase 2, migration 19).
 * GET  /api/library                                  { saved: [video ids], watched: [video ids], available }
 * POST /api/library { action: "save" | "unsave" | "watched", video_id }
 * Before migration 19 GET answers available:false and the Save button stays hidden.
 */
export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const [saved, watched] = await Promise.all([
    db.from("saved_videos").select("video_id").eq("user_id", gate.account.userId).order("created_at", { ascending: false }).limit(1000),
    db.from("watched_videos").select("video_id").eq("user_id", gate.account.userId).limit(5000),
  ]);
  if (saved.error || watched.error) return NextResponse.json({ saved: [], watched: [], available: false });
  return NextResponse.json(
    { saved: (saved.data || []).map((r: any) => r.video_id), watched: (watched.data || []).map((r: any) => r.video_id), available: true },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  if (!takeToken(`library:${gate.account.userId}`, 300, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many changes. Please wait a moment." }, { status: 429 });
  const body = await request.json().catch(() => ({}));
  const id = body?.video_id;
  if (!isVideoId(id)) return NextResponse.json({ error: "Unknown video." }, { status: 400 });
  const db = await createClient();
  const uid = gate.account.userId;
  let error: { message: string } | null = null;
  if (body.action === "save") ({ error } = await db.from("saved_videos").upsert({ user_id: uid, video_id: id }, { onConflict: "user_id,video_id", ignoreDuplicates: true }));
  else if (body.action === "unsave") ({ error } = await db.from("saved_videos").delete().eq("user_id", uid).eq("video_id", id));
  else if (body.action === "watched") ({ error } = await db.from("watched_videos").upsert({ user_id: uid, video_id: id }, { onConflict: "user_id,video_id", ignoreDuplicates: true }));
  else return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  if (error) {
    if (missing(error.message)) return NextResponse.json({ error: "Saving is being set up. Please try again later." }, { status: 503 });
    return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
