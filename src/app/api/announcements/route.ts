import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * "What's new" for users (Phase 6).
 * GET  /api/announcements          latest entries, each with read / unread for this user (from their bell)
 * POST /api/announcements { ids }  mark those entries read (their bell notifications)
 */
export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data: list, error } = await db.from("announcements").select("id, title, body, link, published_at").order("published_at", { ascending: false }).limit(30);
  if (error) return NextResponse.json({ announcements: [], available: false });
  const { data: notes } = await db
    .from("notifications")
    .select("data, read_at")
    .eq("user_id", gate.account.userId)
    .eq("type", "announcement")
    .order("created_at", { ascending: false })
    .limit(200);
  const unread = new Set(((notes as any[]) || []).filter((n) => !n.read_at && n.data?.announcement_id).map((n) => n.data.announcement_id));
  return NextResponse.json({ announcements: (list || []).map((a: any) => ({ ...a, unread: unread.has(a.id) })), available: true });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body?.ids) ? body.ids.filter(isUuid).slice(0, 50) : [];
  if (!ids.length) return NextResponse.json({ updated: 0 });
  const db = await createClient();
  const { data: notes } = await db.from("notifications").select("id, data").eq("user_id", gate.account.userId).eq("type", "announcement").is("read_at", null).limit(200);
  const toMark = ((notes as any[]) || []).filter((n) => ids.includes(n.data?.announcement_id)).map((n) => n.id);
  if (toMark.length) await db.from("notifications").update({ read_at: new Date().toISOString() }).in("id", toMark);
  return NextResponse.json({ updated: toMark.length });
}
