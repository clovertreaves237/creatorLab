import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { CHAT_COLUMNS, getChat, getMessages, isMissingTable, storageMissingResponse, usageOf, type ChatRow } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const notFound = () => NextResponse.json({ error: "Chat not found." }, { status: 404 });

/**
 * GET    /api/chats/:id           the chat with all its messages (own chats only, via row-level security)
 * PATCH  /api/chats/:id { title } rename (stops automatic titles)
 * DELETE /api/chats/:id           delete the chat and its messages (scripts stay in the script history)
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const db = await createClient();
  const { data: chat, error } = await getChat(db, id);
  if (isMissingTable(error)) return storageMissingResponse();
  if (!chat) return notFound();
  const { data: messages, error: mErr } = await getMessages(db, id);
  if (mErr) {
    console.error("[chats] messages:", mErr.message);
    return NextResponse.json({ error: "Could not load this chat." }, { status: 500 });
  }
  return NextResponse.json({ chat: { ...chat, usage: usageOf(chat) }, messages: await withRatings(db, messages || []) });
}

/** Adds the user's saved thumbs (script_feedback.rating) to each script message, so reopened chats show them. */
async function withRatings(db: Awaited<ReturnType<typeof createClient>>, messages: any[]) {
  const ids = messages.map((m) => m?.meta?.script_id).filter((v): v is string => typeof v === "string" && isUuid(v));
  if (!ids.length) return messages;
  const { data, error } = await db.from("script_feedback").select("script_id, rating").in("script_id", ids);
  if (error || !data?.length) return messages; // table missing or no ratings: show as before
  const rating = new Map((data as Array<{ script_id: string; rating: number | null }>).map((r) => [r.script_id, r.rating]));
  return messages.map((m) => (m?.meta?.script_id && rating.has(m.meta.script_id) ? { ...m, meta: { ...m.meta, rating: rating.get(m.meta.script_id) ?? 0 } } : m));
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const body = await request.json().catch(() => ({}));
  const title = typeof body?.title === "string" ? body.title.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  if (!title) return NextResponse.json({ error: "Give the chat a name." }, { status: 400 });
  const db = await createClient();
  const { data, error } = await db
    .from("chats")
    .update({ title, title_locked: true, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select(CHAT_COLUMNS)
    .maybeSingle<ChatRow>();
  if (isMissingTable(error)) return storageMissingResponse();
  if (!data) return notFound();
  return NextResponse.json({ chat: { ...data, usage: usageOf(data) } });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const db = await createClient();
  const { data, error } = await db.from("chats").delete().eq("id", id).select("id");
  if (isMissingTable(error)) return storageMissingResponse();
  if (error) {
    console.error("[chats] delete:", error.message);
    return NextResponse.json({ error: "Could not delete this chat." }, { status: 500 });
  }
  if (!data || data.length === 0) return notFound();
  return NextResponse.json({ deleted: true });
}
