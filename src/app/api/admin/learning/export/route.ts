import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/learning/export?status=pending|approved|rejected|all
 * Downloads the review queue / curated library as JSONL (one example per line) for offline review.
 * Content is already anonymized when it enters the queue (names, emails, phone numbers replaced), comes only
 * from users who opted in, and never includes who wrote it.
 */
export async function GET(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const status = request.nextUrl.searchParams.get("status") || "pending";
  const db = await createClient();
  let query = db
    .from("curated_examples")
    .select("id, niche_id, kind, title, prompt, content, duration_seconds, signals, status, review_note, reviewed_at, created_at")
    .order("created_at", { ascending: true })
    .limit(5000);
  if (status !== "all") query = query.eq("status", ["pending", "approved", "rejected"].includes(status) ? status : "pending");
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Could not export (is the learning migration applied?)." }, { status: 500 });

  const lines = (data || []).map((r: any) =>
    JSON.stringify({
      id: r.id,
      niche: r.niche_id,
      kind: r.kind,
      title: r.title,
      request: r.prompt,
      script: r.content,
      duration_seconds: r.duration_seconds,
      signals: r.signals,
      status: r.status,
      review_note: r.review_note,
      reviewed_at: r.reviewed_at,
      created_at: r.created_at,
    })
  );
  await db.from("audit_log").insert({ actor_id: gate.account.userId, action: "examples_exported", target: "curated_examples", details: { status, rows: lines.length } });
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(lines.join("\n") + (lines.length ? "\n" : ""), {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Content-Disposition": `attachment; filename="creatorlab-examples-${status}-${date}.jsonl"`,
      "Cache-Control": "no-store",
    },
  });
}
