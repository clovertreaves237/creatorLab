import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { getNicheById } from "@/lib/constants/niches";
import { takeToken } from "@/lib/http/rate-limit";
import { summarizeChat, conversationDigest, type StoredMessage } from "@/lib/chat/engine";
import { CHAT_COLUMNS, getChat, getMessages, isMissingTable, storageMissingResponse, usageOf, type ChatRow } from "@/lib/chat/store";
import { chatLimitState } from "@/lib/chat/config";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * POST /api/chats/:id/continue
 * When a chat is full (or close to it): writes a concise summary (goals, decisions, scripts written,
 * preferences), closes the chat, and starts a new chat in the same niche seeded with that summary,
 * so the conversation continues as if nothing was lost. Calling it again returns the same new chat.
 */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Chat not found." }, { status: 404 });

  const db = await createClient();
  const { data: chat, error } = await getChat(db, id);
  if (isMissingTable(error)) return storageMissingResponse();
  if (!chat) return NextResponse.json({ error: "Chat not found." }, { status: 404 });

  // Already handed over? Return that chat instead of making another one.
  const { data: existing } = await db.from("chats").select(CHAT_COLUMNS).eq("parent_chat_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle<ChatRow>();
  if (existing) return NextResponse.json({ chat: { ...existing, usage: usageOf(existing) }, summary: existing.seed_summary });

  const state = chatLimitState({ messages: chat.message_count, tokens: chat.token_estimate });
  if (chat.status !== "complete" && state === "ok") {
    return NextResponse.json({ error: "This chat still has room. Keep going here." }, { status: 400 });
  }
  if (!takeToken(`chat-continue:${gate.account.userId}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Please wait a little before starting another continued chat." }, { status: 429 });
  }

  const { data: messages } = await getMessages(db, id);
  const stored = ((messages as StoredMessage[]) || []).map((m) => ({ role: m.role, kind: m.kind, content: m.content, meta: m.meta }));
  const nicheName = getNicheById(chat.niche_id)?.name || chat.niche_id;
  let summary: string;
  try {
    summary = await summarizeChat(stored, chat.seed_summary, nicheName);
  } catch {
    // AI unavailable: carry over the most recent part of the conversation instead of losing it
    summary = `Recent conversation (summary unavailable):\n${conversationDigest(stored, chat.seed_summary, 4000)}`;
  }

  await db.from("chats").update({ status: "complete", updated_at: new Date().toISOString() }).eq("id", id);
  const baseTitle = chat.title.replace(/\s+\(cont\.( \d+)?\)$/, "");
  const { data: next, error: createErr } = await db
    .from("chats")
    .insert({
      user_id: gate.account.userId,
      niche_id: chat.niche_id,
      title: `${baseTitle} (cont.)`.slice(0, 120),
      seed_summary: summary,
      parent_chat_id: id,
      // the summary already uses part of the new chat's room
      token_estimate: Math.ceil(summary.length / 4),
    })
    .select(CHAT_COLUMNS)
    .single<ChatRow>();
  if (createErr || !next) {
    console.error("[chats] continue:", createErr?.message);
    return NextResponse.json({ error: "Could not start the new chat. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ chat: { ...next, usage: usageOf(next) }, summary }, { status: 201 });
}
