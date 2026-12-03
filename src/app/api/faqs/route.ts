import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_FAQS, showsOn, type Faq } from "@/lib/faq/shared";

export const dynamic = "force-dynamic";

const COLUMNS = "id, slug, question, answer, question_fr, answer_fr, placement, position, published, reviewed_at, updated_at";

/**
 * GET /api/faqs?page=landing|help  (public: signed-out visitors too)
 * The published FAQ for that page, in order. Falls back to the built-in starting answers when the table cannot be
 * read (migration 16 not applied, database unreachable), so the landing page always has true answers.
 */
export async function GET(request: NextRequest) {
  const page = request.nextUrl.searchParams.get("page") === "help" ? "help" : "landing";
  let list: Faq[] = [];
  let source: "database" | "builtin" = "database";
  try {
    const db = await createClient();
    const { data, error } = await db
      .from("faqs")
      .select(COLUMNS)
      .eq("published", true)
      .in("placement", [page, "both"])
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;
    list = (data as Faq[]) || [];
  } catch {
    source = "builtin";
    list = DEFAULT_FAQS.filter((f) => showsOn(f, page));
  }
  const checkedAt = list.reduce<string | null>((latest, f) => (!latest || f.reviewed_at > latest ? f.reviewed_at : latest), null);
  return NextResponse.json(
    { faqs: list, source, checkedAt },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } }
  );
}
