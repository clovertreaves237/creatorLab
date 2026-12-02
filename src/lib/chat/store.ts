import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { estimateTokens, chatLimitState } from "./config";

/**
 * Chats and messages (tables from migration 20261203000001). Always used with the signed-in user's own
 * database client, so row-level security limits every read and write to their own chats.
 */
export const CHAT_COLUMNS = "id, niche_id, title, seed_summary, parent_chat_id, status, message_count, token_estimate, title_locked, created_at, updated_at";
export const MESSAGE_COLUMNS = "id, role, kind, content, meta, created_at";

export interface ChatRow {
  id: string;
  niche_id: string;
  title: string;
  seed_summary: string | null;
  parent_chat_id: string | null;
  status: "active" | "complete";
  message_count: number;
  token_estimate: number;
  title_locked: boolean;
  created_at: string;
  updated_at: string;
}

export function isMissingTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "PGRST205" || err.code === "42P01" || /could not find the table|relation .* does not exist/i.test(err.message || "");
}

export function storageMissingResponse() {
  return NextResponse.json(
    {
      error: "Chat history is not set up yet. An admin needs to apply the latest database update (Creator Engine chats).",
      code: "CHAT_STORAGE_MISSING",
    },
    { status: 503 }
  );
}

export function usageOf(chat: Pick<ChatRow, "message_count" | "token_estimate">) {
  const usage = { messages: chat.message_count || 0, tokens: chat.token_estimate || 0 };
  return { ...usage, state: chatLimitState(usage) };
}

export async function getChat(db: SupabaseClient, id: string) {
  return db.from("chats").select(CHAT_COLUMNS).eq("id", id).maybeSingle<ChatRow>();
}

export async function getMessages(db: SupabaseClient, chatId: string) {
  return db.from("chat_messages").select(MESSAGE_COLUMNS).eq("chat_id", chatId).order("created_at", { ascending: true }).limit(200);
}

export async function addMessage(
  db: SupabaseClient,
  row: { chat_id: string; user_id: string; role: "user" | "assistant"; kind: string; content: string; meta?: Record<string, any> }
) {
  return db
    .from("chat_messages")
    .insert({ ...row, content: row.content.slice(0, 60000), meta: row.meta || {} })
    .select(MESSAGE_COLUMNS)
    .single();
}

/** Adds the new messages to the chat's counters, sets the title once, and closes the chat when it is full. */
export async function bumpChat(
  db: SupabaseClient,
  chat: ChatRow,
  added: { messages: number; text: string },
  title?: string | null
): Promise<ChatRow> {
  const message_count = (chat.message_count || 0) + added.messages;
  const token_estimate = (chat.token_estimate || 0) + estimateTokens(added.text);
  const full = chatLimitState({ messages: message_count, tokens: token_estimate }) === "full";
  const patch: Record<string, any> = { message_count, token_estimate, updated_at: new Date().toISOString() };
  if (title && !chat.title_locked && (chat.title === "New chat" || !chat.title)) patch.title = title.slice(0, 120);
  if (full) patch.status = "complete";
  const { data, error } = await db.from("chats").update(patch).eq("id", chat.id).select(CHAT_COLUMNS).single<ChatRow>();
  if (error) console.error("[chats] could not update counters:", error.message);
  return data || { ...chat, ...patch };
}
