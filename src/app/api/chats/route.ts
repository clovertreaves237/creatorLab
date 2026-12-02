import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isLiveNiche } from "@/lib/constants/niches";
import { CHAT_COLUMNS, isMissingTable, storageMissingResponse, usageOf, type ChatRow } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

/**
 * GET  /api/chats?niche=<id>   the signed-in user's chats in that niche, newest first (each niche has its own history)
 * POST /api/chats { niche_id }  starts an empty chat in a live niche
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const niche = request.nextUrl.searchParams.get("niche") || "";
  if (!isLiveNiche(niche)) return NextResponse.json({ error: "Pick one of the live niches." }, { status: 400 });

  const db = await createClient();
  const { data, error } = await db
    .from("chats")
    .select(CHAT_COLUMNS)
    .eq("user_id", gate.account.userId)
    .eq("niche_id", niche)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (isMissingTable(error)) return storageMissingResponse();
  if (error) {
    console.error("[chats] list:", error.message);
    return NextResponse.json({ error: "Could not load your chats." }, { status: 500 });
  }
  return NextResponse.json({ chats: ((data as ChatRow[]) || []).map((c) => ({ ...c, usage: usageOf(c) })) });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const niche = typeof body?.niche_id === "string" ? body.niche_id : "";
  if (!isLiveNiche(niche)) return NextResponse.json({ error: "Pick one of the live niches." }, { status: 400 });

  const db = await createClient();
  const { data, error } = await db
    .from("chats")
    .insert({ user_id: gate.account.userId, niche_id: niche, title: "New chat" })
    .select(CHAT_COLUMNS)
    .single<ChatRow>();
  if (isMissingTable(error)) return storageMissingResponse();
  if (error || !data) {
    console.error("[chats] create:", error?.message);
    return NextResponse.json({ error: "Could not start a new chat." }, { status: 500 });
  }
  return NextResponse.json({ chat: { ...data, usage: usageOf(data) } }, { status: 201 });
}
