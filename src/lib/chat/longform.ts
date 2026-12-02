import "server-only";
import type { NicheTrainingPack } from "@/lib/training/rules";
import { complete, parseJson, type Turn } from "./llm";
import { spokenWordCount, WPM } from "./config";
import { normalizePlan, sectionMarks, type PlannedSection } from "./plan.ts";
export type { PlannedSection };

/**
 * Long scripts (over 3 minutes), written in sections so quality and timing stay accurate (Phase 2).
 *   1. Plan: an outline of sections with a purpose and a length each (lengths add up to the requested duration).
 *   2. Write each section on its own, with its own word budget (150 words a minute, 140 to 160 accepted),
 *      the outline and the end of the previous section for continuity. Up to 3 drafts per section; the one closest to the word target is kept.
 * Timing marks are computed here from the plan, so they always add up exactly.
 */
export type LongformEvent =
  | { type: "plan"; sections: PlannedSection[] }
  | { type: "section"; index: number; total: number; text: string };

const OUTLINE_SCHEMA = {
  type: "OBJECT",
  properties: {
    sections: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { name: { type: "STRING" }, purpose: { type: "STRING" }, seconds: { type: "INTEGER" } },
        required: ["name", "purpose", "seconds"],
      },
    },
  },
  required: ["sections"],
};

/**
 * A compact rulebook for long scripts. The full training pack is ~62k tokens; sending it on every section call
 * would pass Gemini's per-minute token limit (a 15-minute script makes ~14 calls). Short scripts still get the
 * full pack (src/lib/scripts/gemini.ts). This keeps the structure, hooks, CTA rules and the start of the niche rules.
 */
export function compactRules(pack: Pick<NicheTrainingPack, "coreStructure" | "hookFrameworks" | "ctaRules" | "connectorRules" | "nicheRules">, budget = 36_000): string {
  const parts: Array<[string, string, number]> = [
    ["SCRIPT STRUCTURE", pack.coreStructure, 6_000],
    ["HOOK FRAMEWORKS", pack.hookFrameworks, 4_000],
    ["CALL TO ACTION RULES", pack.ctaRules, 8_000],
    ["CONNECTORS AND TRANSITIONS", pack.connectorRules, 5_000],
    ["NICHE RULES (excerpt)", pack.nicheRules, budget],
  ];
  let left = budget;
  const out: string[] = [];
  for (const [title, text, cap] of parts) {
    if (!text || left <= 500) continue;
    const take = (text || "").slice(0, Math.min(cap, left));
    left -= take.length;
    out.push(`--- ${title} ---\n${take}`);
  }
  return out.join("\n\n");
}

function wordsFor(seconds: number) {
  return { target: Math.round((seconds / 60) * WPM.target), min: Math.round((seconds / 60) * WPM.min), max: Math.round((seconds / 60) * WPM.max) };
}

function cleanSection(text: string): string {
  return text
    .replace(/^\s*\[\d+:\d+(?::\d+)?\s*-\s*\d+:\d+(?::\d+)?\][^:\n]*:\s*/gm, "") // the model must not add its own marks
    .replace(/\*\*/g, "")
    .replace(/^#+\s.*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function* writeLongScript(args: {
  /** A compact rulebook (compactRules), not the full pack. */
  rulesText: string;
  topic: string;
  request: string;
  chatContext: string;
  durationSeconds: number;
  signal?: AbortSignal;
}): AsyncGenerator<LongformEvent, { script: string; plan: PlannedSection[] }> {
  const { durationSeconds: duration } = args;
  const system = `You are an elite video scriptwriter for African and global creators, brand owners and entrepreneurs.
The user is ALWAYS the creator speaking to camera in their own voice, to their own viewers or clients. Never write as an outside adviser talking to the user.
Write natural spoken language: no robotic "First, Second, Third" or "Step 1, Step 2" lists; connect ideas with conversational bridges.
Follow the CreatorLab training documents below (hooks, structure, calls to action).

=================== CREATORLAB TRAINING DOCUMENTS ===================
${args.rulesText}
=================== END OF TRAINING DOCUMENTS ===================`;

  // 1. Plan
  // About one section per minute: long single sections come back too short
  const count = Math.max(4, Math.min(18, Math.round(duration / 60)));
  let plan: PlannedSection[] = [];
  try {
    const outlineText = await complete(
      system,
      [
        {
          role: "user",
          text: `Plan a ${Math.round(duration / 60)} minute (${duration} seconds) spoken video script.
Topic: ${args.topic}
Request: ${args.request}
${args.chatContext}

Return JSON {"sections":[{"name","purpose","seconds"}]} with about ${count} sections whose seconds add up to ${duration}.
The first section is "Hook" (10 to 20 seconds). The last section is "Closing Call to Action". Middle sections each cover ONE distinct idea in a logical order, each with a concrete purpose (what is said, which example or proof). No two sections may cover the same idea.`,
        },
      ],
      { json: true, schema: OUTLINE_SCHEMA, maxTokens: 1500, temperature: 0.6, signal: args.signal, retryRateLimit: true }
    );
    plan = parseJson<{ sections: PlannedSection[] }>(outlineText)?.sections || [];
  } catch (e) {
    if (args.signal?.aborted) throw e;
    console.warn("[longform] outline failed, using fallback plan:", (e as Error)?.message);
  }
  plan = normalizePlan(plan, duration);
  yield { type: "plan", sections: plan };

  // 2. Sections
  const marks = sectionMarks(plan);
  const outlineList = plan.map((s, i) => `${i + 1}. ${s.name} (${s.seconds}s): ${s.purpose}`).join("\n");
  const written: string[] = [];
  for (let i = 0; i < plan.length; i++) {
    const sec = plan[i];
    const budget = wordsFor(sec.seconds);
    const previous = written.length ? written[written.length - 1].split(/\s+/).slice(-120).join(" ") : "";
    const ask = (extra = "") => `Write ONLY the spoken words for section ${i + 1} of ${plan.length} of this ${Math.round(duration / 60)} minute script.

Topic: ${args.topic}
Request: ${args.request}
${args.chatContext}

Full outline (for continuity; write only section ${i + 1}):
${outlineList}

This section: ${sec.name}. Purpose: ${sec.purpose}
Length: ${sec.seconds} seconds of speech = about ${budget.target} words (between ${budget.min} and ${budget.max}). Count carefully: shorter than ${budget.min} words leaves the video short.
${previous ? `The previous section ended with: "...${previous}"\nContinue naturally from there. Do not repeat anything already said.` : "This is the opening: start with the hook immediately, no greeting."}
${i === plan.length - 1 ? "End with one specific call to action (exact action, channel, payoff)." : "Do not wrap up the video or add a call to action yet."}
Plain spoken text only: no timing marks, no section title, no markdown, no stage directions.${extra}`;

    // Up to 3 drafts; keep the one closest to the word target
    let text = "";
    let best = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const count = text ? spokenWordCount(text) : 0;
      const short = count < budget.min;
      const fix =
        attempt === 0
          ? ""
          : `\nYour previous draft had ${count} words, which is too ${short ? "short" : "long"}. Rewrite it with about ${budget.target} words (between ${budget.min} and ${budget.max})${short ? ": add a concrete example, a detail or a short story, not filler" : ""}.`;
      const turns: Turn[] = [{ role: "user", text: ask(fix) }];
      text = cleanSection(
        await complete(system, turns, { maxTokens: Math.min(8192, Math.round(budget.max * 2.2) + 200), temperature: 0.8, signal: args.signal, timeoutMs: 45_000, retryRateLimit: true })
      );
      if (!best || Math.abs(spokenWordCount(text) - budget.target) < Math.abs(spokenWordCount(best) - budget.target)) best = text;
      const n = spokenWordCount(text);
      if (n >= budget.min * 0.95 && n <= budget.max * 1.05) break;
    }
    text = best;
    written.push(text);
    yield { type: "section", index: i, total: plan.length, text: `${i ? "\n\n" : ""}${marks[i]} ${text}` };
  }
  const script = plan.map((_, i) => `${marks[i]} ${written[i]}`).join("\n\n");
  return { script, plan };
}

/** Sections in the same shape as the one-pass writer ({timingMark, sectionName, content}). */
export function sectionsFromScript(script: string): Array<{ timingMark: string; sectionName: string; content: string }> {
  const re = /\[(\d+:\d+(?::\d+)?\s*-\s*\d+:\d+(?::\d+)?)\]\s*([^:\n]+)?:\s*([^[]+)/g;
  const out: Array<{ timingMark: string; sectionName: string; content: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(script))) out.push({ timingMark: m[1].trim(), sectionName: (m[2] || "Section").trim(), content: m[3].trim() });
  return out;
}
