import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { takeToken } from "@/lib/http/rate-limit";

const KINDS = ["bug", "idea", "question", "praise", "article", "script"] as const;
const SCRIPT_REASONS = ["too_long", "too_short", "wrong_tone", "not_accurate", "not_my_niche", "repetitive", "other"];
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * Feedback (Phase 5).
 * POST /api/feedback { kind, message?, rating?, page?, article?, helpful?, script_id?, reasons? }
 * GET  /api/feedback   the user's own feedback with the team's replies
 */
export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  if (!takeToken(`feedback:${gate.account.userId}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Thanks! You have sent a lot of feedback this hour; please try again later." }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  const kind = KINDS.includes(body?.kind) ? (body.kind as (typeof KINDS)[number]) : null;
  if (!kind) return NextResponse.json({ error: "Choose what kind of feedback this is." }, { status: 400 });
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  const rating = Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5 ? body.rating : null;
  const page = typeof body.page === "string" && body.page.startsWith("/") ? body.page.slice(0, 300) : null;

  const context: Record<string, unknown> = {};
  if (kind === "article") {
    if (typeof body.article !== "string" || !/^[a-z0-9-]{2,40}$/.test(body.article) || typeof body.helpful !== "boolean") {
      return NextResponse.json({ error: "Invalid help feedback." }, { status: 400 });
    }
    context.article = body.article;
    context.helpful = body.helpful;
  } else if (kind === "script") {
    if (!isUuid(body.script_id)) return NextResponse.json({ error: "Unknown script." }, { status: 400 });
    context.script_id = body.script_id;
    context.reasons = Array.isArray(body.reasons) ? body.reasons.filter((r: unknown) => typeof r === "string" && SCRIPT_REASONS.includes(r)).slice(0, 6) : [];
  } else if (!message && !rating) {
    return NextResponse.json({ error: "Write a few words so we can help." }, { status: 400 });
  }
  if (typeof body.device === "string") context.device = body.device.slice(0, 120);

  const db = await createClient();
  const { error } = await db.from("feedback").insert({ user_id: gate.account.userId, kind, message: message || null, rating, page, context });
  if (error) {
    console.error("[feedback]", error.message);
    return NextResponse.json(
      { error: /feedback|does not exist|schema cache/i.test(error.message) ? "Feedback is being set up. Please try again later." : "Could not send. Please try again." },
      { status: 500 }
    );
  }
  return NextResponse.json({ sent: true });
}

export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db
    .from("feedback")
    .select("id, kind, message, rating, status, admin_reply, replied_at, created_at")
    .eq("user_id", gate.account.userId)
    .in("kind", ["bug", "idea", "question", "praise"])
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) return NextResponse.json({ feedback: [], available: false });
  return NextResponse.json({ feedback: data || [], available: true });
}
