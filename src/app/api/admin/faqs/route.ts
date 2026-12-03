import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { FAQ_LIMITS, isPlacement, slugify } from "@/lib/faq/shared";

export const dynamic = "force-dynamic";

const COLUMNS = "id, slug, question, answer, question_fr, answer_fr, placement, position, published, reviewed_at, updated_at";
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const missing = (m: string) => /faqs|does not exist|schema cache/i.test(m);
const notReady = () =>
  NextResponse.json({ error: "The FAQ is not set up yet: apply supabase/migrations/20261209000001_faqs.sql.", code: "FAQ_MISSING" }, { status: 503 });

/** Validates question/answer (English required, French optional but in pairs) and placement. */
function readFields(body: any): { ok: true; fields: Record<string, unknown> } | { ok: false; error: string } {
  const question = clean(body?.question, FAQ_LIMITS.question);
  const answer = clean(body?.answer, FAQ_LIMITS.answer);
  const question_fr = clean(body?.question_fr, FAQ_LIMITS.question) || null;
  const answer_fr = clean(body?.answer_fr, FAQ_LIMITS.answer) || null;
  if (question.length < 5) return { ok: false, error: "Question: at least 5 characters." };
  if (answer.length < 5) return { ok: false, error: "Answer: at least 5 characters." };
  if (Boolean(question_fr) !== Boolean(answer_fr)) return { ok: false, error: "French: fill in both the question and the answer, or leave both empty." };
  if ((question_fr && question_fr.length < 5) || (answer_fr && answer_fr.length < 5)) return { ok: false, error: "French: at least 5 characters each." };
  if (!isPlacement(body?.placement)) return { ok: false, error: "Choose where it shows." };
  return { ok: true, fields: { question, answer, question_fr, answer_fr, placement: body.placement, published: body?.published !== false } };
}

/**
 * Admin: managed FAQ (migration 16). Every change is audited by a database trigger.
 * GET                                       all answers (published and hidden), in order
 * POST   { question, answer, question_fr?, answer_fr?, placement, published? }   add (at the end)
 * PATCH  { id, ...fields }                  edit (counts as checked: reviewed_at = now)
 * PATCH  { id, action: "reviewed" }         mark as checked, nothing else changes
 * PATCH  { id, action: "move", direction: "up" | "down" }   reorder
 * DELETE { id }                             delete for good (hiding is usually better)
 */
export async function GET() {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db.from("faqs").select(COLUMNS).order("position").order("created_at");
  if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: "Could not load the FAQ." }, { status: 500 });
  return NextResponse.json({ faqs: data || [] });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const r = readFields(body);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const db = await createClient();
  const { data: last } = await db.from("faqs").select("position").order("position", { ascending: false }).limit(1).maybeSingle();
  const base = slugify(String(r.fields.question));
  const slug = `${base}-${Date.now().toString(36).slice(-4)}`.slice(0, 60);
  const { data, error } = await db
    .from("faqs")
    .insert({ ...r.fields, slug, position: ((last as any)?.position ?? 0) + 10, created_by: gate.account.userId, updated_by: gate.account.userId })
    .select(COLUMNS)
    .single();
  if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: "Could not add this answer." }, { status: 400 });
  return NextResponse.json({ faq: data });
}

export async function PATCH(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (!isUuid(body?.id)) return NextResponse.json({ error: "Unknown answer." }, { status: 400 });
  const db = await createClient();
  const now = new Date().toISOString();

  if (body.action === "reviewed") {
    const { error } = await db.from("faqs").update({ reviewed_at: now, updated_by: gate.account.userId }).eq("id", body.id);
    if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: "Could not save." }, { status: 400 });
    return NextResponse.json({ ok: true, reviewed_at: now });
  }

  if (body.action === "move") {
    const { data: all, error } = await db.from("faqs").select("id, position").order("position").order("created_at");
    if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: "Could not reorder." }, { status: 400 });
    const list = (all as Array<{ id: string; position: number }>) || [];
    const i = list.findIndex((x) => x.id === body.id);
    const j = body.direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= list.length) return NextResponse.json({ ok: true });
    [list[i], list[j]] = [list[j], list[i]];
    // Renumber in steps of 10 so later inserts fit in between
    for (let k = 0; k < list.length; k++) {
      if (list[k].position !== (k + 1) * 10) await db.from("faqs").update({ position: (k + 1) * 10 }).eq("id", list[k].id);
    }
    return NextResponse.json({ ok: true });
  }

  const r = readFields(body);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 400 });
  const { data, error } = await db
    .from("faqs")
    .update({ ...r.fields, reviewed_at: now, updated_at: now, updated_by: gate.account.userId })
    .eq("id", body.id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: "Could not save." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Unknown answer." }, { status: 404 });
  return NextResponse.json({ faq: data });
}

export async function DELETE(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (!isUuid(body?.id)) return NextResponse.json({ error: "Unknown answer." }, { status: 400 });
  const db = await createClient();
  const { error } = await db.from("faqs").delete().eq("id", body.id);
  if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: "Could not delete." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
