import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const EXAMPLE_COLUMNS = "id, niche_id, kind, title, prompt, content, duration_seconds, signals, status, review_note, reviewed_at, created_at";
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const missing = (msg: string) => /curated_examples|learning_overview|collect_improvement|review_curated|does not exist|schema cache/i.test(msg);
const notReady = () =>
  NextResponse.json({ error: "The learning tables are not set up yet: apply supabase/migrations/20261205000001_learning_loop.sql.", code: "LEARNING_MISSING" }, { status: 503 });

/**
 * Admin: learning from usage (Phase 4).
 * GET  /api/admin/learning?status=pending&days=30   overview counts + examples with that status
 * POST /api/admin/learning { action: "collect" }                                   run the collector now
 * POST /api/admin/learning { action: "review", id, status, content?, title?, note? }  approve / reject / edit
 * POST /api/admin/learning { action: "delete", id }                                 remove an example
 * Everything goes through admin-only database functions or row-level security, with the session of the admin.
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const params = request.nextUrl.searchParams;
  const status = ["pending", "approved", "rejected"].includes(params.get("status") || "") ? params.get("status")! : "pending";
  const days = Math.min(365, Math.max(1, Number(params.get("days")) || 30));
  const db = await createClient();
  const [overview, list] = await Promise.all([
    db.rpc("learning_overview", { p_days: days }),
    db.from("curated_examples").select(EXAMPLE_COLUMNS).eq("status", status).order("created_at", { ascending: false }).limit(100),
  ]);
  if (overview.error && missing(overview.error.message)) return notReady();
  if (overview.error || list.error) {
    console.error("[admin/learning]", overview.error?.message || list.error?.message);
    return NextResponse.json({ error: "Could not load learning data." }, { status: 500 });
  }
  return NextResponse.json({ overview: overview.data, status, examples: list.data || [] });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const db = await createClient();

  if (body?.action === "collect") {
    const days = Math.min(365, Math.max(1, Number(body.days) || 30));
    const { data, error } = await db.rpc("collect_improvement_candidates", { p_since: `${days} days` });
    if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: error.message }, { status: 400 });
    await db.from("audit_log").insert({ actor_id: gate.account.userId, action: "examples_collected", target: "curated_examples", details: { days, added: data } });
    return NextResponse.json({ added: data ?? 0 });
  }

  if (body?.action === "review") {
    if (!isUuid(body.id) || !["pending", "approved", "rejected"].includes(body.status)) return NextResponse.json({ error: "Invalid review." }, { status: 400 });
    const { error } = await db.rpc("review_curated_example", {
      p_id: body.id,
      p_status: body.status,
      p_content: typeof body.content === "string" ? body.content.slice(0, 40000) : null,
      p_title: typeof body.title === "string" ? body.title.slice(0, 200) : null,
      p_note: typeof body.note === "string" ? body.note.slice(0, 500) : null,
    });
    if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ reviewed: true });
  }

  if (body?.action === "delete") {
    if (!isUuid(body.id)) return NextResponse.json({ error: "Invalid example." }, { status: 400 });
    const { error } = await db.from("curated_examples").delete().eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await db.from("audit_log").insert({ actor_id: gate.account.userId, action: "example_deleted", target: body.id });
    return NextResponse.json({ deleted: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
