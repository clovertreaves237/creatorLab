import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isLiveNiche } from "@/lib/constants/niches";

/**
 * POST /api/my-niches { niche_id }  adds a live niche to the user's collection (their saved niches),
 * so they can move back and forth between niches. Removing niches stays on the Niches page.
 */
export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const niche = typeof body?.niche_id === "string" ? body.niche_id : "";
  if (!isLiveNiche(niche)) return NextResponse.json({ error: "Only live niches can be added." }, { status: 400 });
  const db = await createClient();
  const { data: existing } = await db.from("user_niches").select("niche_id").eq("user_id", gate.account.userId).eq("niche_id", niche).maybeSingle();
  if (!existing) {
    const { error } = await db.from("user_niches").insert({ user_id: gate.account.userId, niche_id: niche });
    if (error) {
      console.error("[my-niches] add:", error.message);
      return NextResponse.json({ error: "Could not add this niche. Please try again." }, { status: 500 });
    }
  }
  return NextResponse.json({ added: !existing, niche_id: niche });
}

/** GET /api/my-niches  the user's saved live niches (header niche switcher). */
export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db.from("user_niches").select("niche_id").eq("user_id", gate.account.userId);
  if (error) return NextResponse.json({ niches: [] });
  const niches = ((data as { niche_id: string }[] | null) || []).map((r) => r.niche_id).filter((id) => isLiveNiche(id));
  return NextResponse.json({ niches }, { headers: { "Cache-Control": "private, no-store" } });
}
