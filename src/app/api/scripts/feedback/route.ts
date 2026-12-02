import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * POST /api/scripts/feedback { script_id, rating?: 1 | -1 | 0, copied?: true }
 * Thumbs up / down (0 removes the rating) and "copied" on the user's OWN script (row-level security checks it).
 * These signals decide which scripts may become examples (only with the user's opt-in, after admin review).
 */
export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (!isUuid(body?.script_id)) return NextResponse.json({ error: "Unknown script." }, { status: 400 });
  const hasRating = body.rating === 1 || body.rating === -1 || body.rating === 0;
  if (!hasRating && body.copied !== true) return NextResponse.json({ error: "Nothing to save." }, { status: 400 });

  const db = await createClient();
  const { data: existing, error: readErr } = await db
    .from("script_feedback")
    .select("id, rating, copied")
    .eq("script_id", body.script_id)
    .eq("user_id", gate.account.userId)
    .maybeSingle();
  if (readErr) {
    // Table missing (migration 20261205000001 not applied): feedback is optional, never an error for the user
    return NextResponse.json({ saved: false });
  }
  const patch = {
    ...(hasRating ? { rating: body.rating === 0 ? null : body.rating } : {}),
    ...(body.copied === true ? { copied: true } : {}),
    updated_at: new Date().toISOString(),
  };
  const { error } = existing
    ? await db.from("script_feedback").update(patch).eq("id", existing.id)
    : await db.from("script_feedback").insert({ script_id: body.script_id, user_id: gate.account.userId, rating: null, copied: false, ...patch });
  if (error) {
    console.error("[feedback]", error.message);
    return NextResponse.json({ saved: false }, { status: 400 });
  }
  return NextResponse.json({ saved: true });
}
