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
