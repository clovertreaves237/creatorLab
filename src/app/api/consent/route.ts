import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * "Help improve CreatorLab" (Phase 4). Off by default. When on, the user's scripts that THEY mark good
 * (thumbs up or copied) can be anonymized into the review queue; an admin approves before anything is used.
 * Turning it off removes all of the user's examples (database trigger forget_improvement_examples).
 *
 * GET  /api/consent             { optIn, since, available }
 * POST /api/consent { optIn }   change it
 */
export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db.from("profiles").select("improvement_opt_in, improvement_opt_in_at").eq("id", gate.account.userId).maybeSingle();
  if (error) return NextResponse.json({ optIn: false, since: null, available: false });
  return NextResponse.json({ optIn: Boolean((data as any)?.improvement_opt_in), since: (data as any)?.improvement_opt_in_at ?? null, available: true });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (typeof body?.optIn !== "boolean") return NextResponse.json({ error: "Choose yes or no." }, { status: 400 });
  const db = await createClient();
  const { error } = await db
    .from("profiles")
    .update({ improvement_opt_in: body.optIn, improvement_opt_in_at: body.optIn ? new Date().toISOString() : null })
    .eq("id", gate.account.userId);
  if (error) {
    console.error("[consent]", error.message);
    return NextResponse.json({ error: /improvement_opt_in|column/i.test(error.message) ? "This setting is not switched on yet. Please try again later." : "Could not save. Please try again." }, { status: 500 });
  }
  try {
    await db.from("activity_events").insert({ user_id: gate.account.userId, event_type: body.optIn ? "consent_given" : "consent_withdrawn", target: "improvement" });
  } catch {
    /* tracking never blocks the choice */
  }
  return NextResponse.json({ optIn: body.optIn });
}
