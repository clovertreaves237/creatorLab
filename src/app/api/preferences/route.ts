import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isThemeId } from "@/lib/theme/themes";
import { isHexColor } from "@/lib/theme/accent";

/**
 * GET / POST { theme?, accent? }: the signed-in user's site theme and personal accent colour, so they follow the user
 * to other devices. accent = "#rrggbb" or null (the theme's own colour). profiles.ui_accent needs migration
 * 20261207000001; without it the accent stays on the device only.
 */
export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const full = await db.from("profiles").select("ui_theme, ui_accent").eq("id", gate.account.userId).maybeSingle();
  if (!full.error) return NextResponse.json({ theme: (full.data as any)?.ui_theme ?? null, accent: (full.data as any)?.ui_accent ?? null });
  const { data, error } = await db.from("profiles").select("ui_theme").eq("id", gate.account.userId).maybeSingle();
  if (error) return NextResponse.json({ theme: null, accent: null });
  return NextResponse.json({ theme: (data as any)?.ui_theme ?? null, accent: null });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const patch: Record<string, string | null> = {};
  if ("theme" in (body || {})) {
    if (!isThemeId(body.theme)) return NextResponse.json({ error: "Unknown theme." }, { status: 400 });
    patch.ui_theme = body.theme;
  }
  if ("accent" in (body || {})) {
    if (body.accent !== null && !isHexColor(body.accent)) return NextResponse.json({ error: "Unknown colour." }, { status: 400 });
    patch.ui_accent = body.accent ? String(body.accent).toLowerCase() : null;
  }
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Nothing to save." }, { status: 400 });
  const db = await createClient();
  const { error } = await db.from("profiles").update(patch).eq("id", gate.account.userId);
  if (error) {
    console.error("[preferences]", error.message);
    return NextResponse.json({ error: "Saved on this device only." }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
