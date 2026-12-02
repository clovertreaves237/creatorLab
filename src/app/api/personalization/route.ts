import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { ONBOARDING_OPTIONS } from "@/lib/constants/onboarding";

/**
 * The user's personalization profile (Phase 3). The Creator Engine reads it on every request
 * (src/lib/chat/profile.ts), so changes apply to the very next message.
 *
 * GET    /api/personalization          view it
 * POST   /api/personalization { ... }  save it (only known options; free text trimmed and capped)
 * DELETE /api/personalization          clear it (the account, name, photo, niches and onboarding stay)
 *
 * audience / content_style need migration 20261204000001; without it the other fields still save.
 */
const FULL = "user_type, experience_level, platforms, goals, content_language, country, city, audience, content_style, personalization_updated_at";
const BASIC = "user_type, experience_level, platforms, goals, content_language, country, city";

const pick = (v: unknown, allowed: readonly string[]) => (typeof v === "string" && allowed.includes(v) ? v : null);
const pickMany = (v: unknown, allowed: readonly string[]) =>
  Array.isArray(v) ? Array.from(new Set(v.filter((x) => typeof x === "string" && allowed.includes(x)))).slice(0, 10) : [];
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) || null : null);
const values = (group: keyof typeof ONBOARDING_OPTIONS) => ONBOARDING_OPTIONS[group].map((o) => o.value);

export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  let { data, error } = await db.from("profiles").select(FULL).eq("id", gate.account.userId).maybeSingle();
  let extended = true;
  if (error) {
    extended = false;
    ({ data, error } = await db.from("profiles").select(BASIC).eq("id", gate.account.userId).maybeSingle());
  }
  if (error) return NextResponse.json({ error: "Could not load your personalization." }, { status: 500 });
  return NextResponse.json({ personalization: data || {}, extended, options: ONBOARDING_OPTIONS });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const base = {
    user_type: pick(body.user_type, values("userType")),
    experience_level: pick(body.experience_level, values("experience")),
    platforms: pickMany(body.platforms, values("platforms")),
    goals: pickMany(body.goals, values("goals")),
    content_language: pick(body.content_language, values("language")),
    country: text(body.country, 60),
    city: text(body.city, 60),
  };
  const extra = { audience: text(body.audience, 300), content_style: text(body.content_style, 300), personalization_updated_at: new Date().toISOString() };
  const db = await createClient();
  let { error } = await db.from("profiles").update({ ...base, ...extra }).eq("id", gate.account.userId);
  let partial = false;
  if (error && /audience|content_style|personalization_updated_at|column/i.test(error.message)) {
    partial = true; // migration 20261204000001 not applied yet
    ({ error } = await db.from("profiles").update(base).eq("id", gate.account.userId));
  }
  if (error) {
    console.error("[personalization] save:", error.message);
    return NextResponse.json({ error: "Could not save. Please try again." }, { status: 500 });
  }
  return NextResponse.json({
    success: true,
    partial,
    message: partial ? "Saved, except audience and content style (an admin still needs to apply the latest database update)." : "Saved. The Creator Engine uses this from your next message.",
  });
}

export async function DELETE() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const cleared = { user_type: null, experience_level: null, platforms: [], goals: [], content_language: null, country: null, city: null };
  let { error } = await db
    .from("profiles")
    .update({ ...cleared, audience: null, content_style: null, personalization_updated_at: new Date().toISOString() })
    .eq("id", gate.account.userId);
  if (error && /audience|content_style|personalization_updated_at|column/i.test(error.message)) {
    ({ error } = await db.from("profiles").update(cleared).eq("id", gate.account.userId));
  }
  if (error) {
    console.error("[personalization] clear:", error.message);
    return NextResponse.json({ error: "Could not clear it. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ cleared: true });
}
