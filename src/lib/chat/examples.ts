import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Retrieval for the Creator Engine (Phase 4, layer a): nothing is retrained. At generation time we add
 *  - up to 2 APPROVED examples from the curated library for this niche (closest in length), as style references;
 *  - the user's own recent script topics in this niche, so new scripts build on them without repeating.
 * Both are optional: if the library is empty or the tables do not exist yet, nothing is added.
 */
export async function approvedExamples(db: SupabaseClient, nicheId: string, durationSeconds: number, limit = 2) {
  const { data, error } = await db
    .from("curated_examples")
    .select("id, title, content, duration_seconds")
    .eq("niche_id", nicheId)
    .eq("status", "approved")
    .order("reviewed_at", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return (data as Array<{ id: string; title: string; content: string; duration_seconds: number | null }>)
    .sort((a, b) => Math.abs((a.duration_seconds || 60) - durationSeconds) - Math.abs((b.duration_seconds || 60) - durationSeconds))
    .slice(0, limit);
}

export function examplesForPrompt(examples: Array<{ title: string; content: string }>): string {
  if (!examples.length) return "";
  const blocks = examples.map((e, i) => `Example ${i + 1} (${e.title}):\n${e.content.slice(0, 1500)}${e.content.length > 1500 ? "\n[...]" : ""}`);
  return `STYLE REFERENCES (approved CreatorLab scripts in this niche). Learn their structure, pacing and energy. Never copy their sentences, facts, names or offers:\n${blocks.join("\n\n")}`;
}

export async function recentOwnTopics(db: SupabaseClient, userId: string, nicheId: string, limit = 5): Promise<string[]> {
  const { data } = await db
    .from("generated_scripts")
    .select("topic, created_at")
    .eq("user_id", userId)
    .eq("niche_id", nicheId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data as Array<{ topic: string }>) || []).map((r) => r.topic).filter(Boolean);
}
