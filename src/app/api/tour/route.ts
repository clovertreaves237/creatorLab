import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * First-time tour (Phase 5): shown once per account.
 * GET  /api/tour   { show } (true only for signed-in users who finished setup and never finished/skipped the tour)
 * POST /api/tour   marks it done (finished or skipped)
 */
export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db.from("profiles").select("tour_completed_at, onboarding_completed_at").eq("id", gate.account.userId).maybeSingle();
  if (error) return NextResponse.json({ show: false });
  const r = data as any;
  return NextResponse.json({ show: Boolean(r?.onboarding_completed_at) && !r?.tour_completed_at });
}

export async function POST() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { error } = await db.from("profiles").update({ tour_completed_at: new Date().toISOString() }).eq("id", gate.account.userId);
  if (error) return NextResponse.json({ saved: false });
  return NextResponse.json({ saved: true });
}
