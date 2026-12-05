/**
 * "Why this worked" analysis + "draft a script idea" from a real video.
 * No framework/database imports: the server routes wire storage around it, and it can be tested directly.
 *
 * Evidence per platform:
 *   YouTube -> Gemini reads the public video itself (audio + frames) from its URL. Long videos: first 10:00.
 *   TikTok  -> no transcript source is available (no official API; downloading breaks TikTok's terms), so the
 *              analysis uses the caption, metrics and thumbnail image and is labeled "limited".
 */

export const PROMPT_VERSION = 2;
/** Default models and address; the server passes the admin portal values (AI model tab) to generateInsight. */
const DEFAULT_AI = { baseUrl: "https://generativelanguage.googleapis.com/v1beta", models: ["gemini-flash-latest", "gemini-3-flash-preview", "gemini-flash-lite-latest"] };
export type InsightAi = { baseUrl: string; models: string[] };
const VIDEO_WINDOW_SECONDS = 300;

export type EvidenceType = "transcript" | "metadata" | "inference";
export type Confidence = "high" | "medium" | "low";

export interface InsightInput {
  videoId: string;
  platform: "youtube" | "tiktok";
  title: string;
  description: string;
  channel: string;
  niche: string;
  durationSeconds: number;
  publishedAt: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  /** Typical numbers for this channel, from the creator's other videos stored in CreatorLab (null if none). */
  channelTypical: { videos: number; medianViews: number } | null;
}

export interface VideoInsight {
  evidence: "video" | "metadata";
  coverage: string | null; // e.g. "first 10:00 of 40:53"
  summary: string;
  hook: { quote: string; at: string } | null;
  structure: { at: string; label: string }[];
  keyPoints: string[];
  callToAction: { quote: string; at: string } | null;
  reasons: { reason: string; evidence: string; evidenceType: EvidenceType; confidence: Confidence }[];
  suggestions: [string, string, string];
  verdict: string;
  transcriptSummary: string;
}

export interface ScriptDraft {
  workingTitle: string;
  hook: string;
  angle: string;
  beats: string[];
  callToAction: string;
}

/* ------------------------------------------------------------------ helpers (pure) */

/** 125 -> "2:05", 2453 -> "40:53", 3690 -> "1:01:30" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Rewrites raw second counts like "2453s" or "2453 seconds" (60+) as minutes:seconds. */
export function fixRawSeconds(text: string): string {
  return String(text || "").replace(/\b(\d{2,6})\s?(?:s|sec|secs|seconds)\b/gi, (m, n) => (Number(n) >= 60 ? formatDuration(Number(n)) : m));
}

/** Small stable hash (FNV-1a) of the evidence an analysis was built from. */
export function evidenceHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** Word-set (Jaccard) similarity of two analyses, 0..1. Used to flag near-identical (templated) results. */
export function insightSimilarity(a: VideoInsight, b: VideoInsight): number {
  const words = (x: VideoInsight) =>
    new Set(
      [x.summary, ...x.reasons.map((r) => r.reason), ...x.suggestions, x.verdict]
        .join(" ")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

const str = (v: unknown, max = 600) => fixRawSeconds(typeof v === "string" ? v.trim() : "").slice(0, max);
const at = (v: unknown) => {
  const t = typeof v === "string" ? v.trim() : "";
  return /^\d{1,2}:\d{2}(:\d{2})?$/.test(t) ? t : /^\d+$/.test(t) ? formatDuration(Number(t)) : "";
};

/** Validates and cleans the model's JSON. Metadata-only analyses can never claim transcript evidence. */
export function normalizeInsight(raw: any, evidence: "video" | "metadata", coverage: string | null): VideoInsight {
  if (!raw || typeof raw !== "object") throw new Error("The analysis came back empty.");
  const reasons = (Array.isArray(raw.reasons) ? raw.reasons : [])
    .map((r: any) => {
      let evidenceType: EvidenceType = ["transcript", "metadata", "inference"].includes(r?.evidenceType) ? r.evidenceType : "inference";
      if (evidence === "metadata" && evidenceType === "transcript") evidenceType = "inference";
      const confidence: Confidence = ["high", "medium", "low"].includes(r?.confidence) ? r.confidence : "medium";
      return { reason: str(r?.reason, 300), evidence: str(r?.evidence, 300), evidenceType, confidence };
    })
    .filter((r: any) => r.reason)
    .slice(0, 5);
  const suggestions = (Array.isArray(raw.suggestions) ? raw.suggestions : []).map((s: unknown) => str(s, 300)).filter(Boolean).slice(0, 3);
  if (!str(raw.summary) || reasons.length === 0 || suggestions.length < 3) {
    throw new Error("The analysis was incomplete.");
  }
  const hook = evidence === "video" && raw.hook && str(raw.hook.quote) ? { quote: str(raw.hook.quote, 300), at: at(raw.hook.at) || "0:00" } : null;
  const cta = evidence === "video" && raw.callToAction && str(raw.callToAction.quote) ? { quote: str(raw.callToAction.quote, 300), at: at(raw.callToAction.at) } : null;
  return {
    evidence,
    coverage,
    summary: str(raw.summary, 700),
    hook,
    structure:
      evidence === "video"
        ? (Array.isArray(raw.structure) ? raw.structure : []).map((s: any) => ({ at: at(s?.at), label: str(s?.label, 160) })).filter((s: any) => s.label).slice(0, 8)
        : [],
    keyPoints: (Array.isArray(raw.keyPoints) ? raw.keyPoints : []).map((k: unknown) => str(k, 220)).filter(Boolean).slice(0, 6),
    callToAction: cta,
    reasons,
    suggestions: suggestions as [string, string, string],
    verdict: str(raw.verdict, 240),
    transcriptSummary: evidence === "video" ? str(raw.transcriptSummary, 1200) : "",
  };
}

/* ------------------------------------------------------------------ prompts */

function factsBlock(v: InsightInput, coverage: string | null): string {
  const n = (x: number | null) => (x === null || x === undefined ? "hidden" : x.toLocaleString("en-US"));
  return [
    `Platform: ${v.platform === "youtube" ? "YouTube" : "TikTok"}`,
    `Niche: ${v.niche}`,
    `Channel / creator: ${v.channel}`,
    `Title / caption: ${v.title}`,
    v.description ? `Description (summarised): ${v.description.slice(0, 1200)}` : "Description: none",
    `Length: ${formatDuration(v.durationSeconds)}${coverage ? ` (you are given ${coverage})` : ""}`,
    `Published: ${v.publishedAt ? v.publishedAt.slice(0, 10) : "unknown"}`,
    `Views: ${n(v.views)} | Likes: ${n(v.likes)} | Comments: ${n(v.comments)}`,
    v.channelTypical
      ? `This channel's typical views in CreatorLab: median ${v.channelTypical.medianViews.toLocaleString("en-US")} across ${v.channelTypical.videos} other stored videos`
      : "This channel's typical numbers: not available (do not compare to a channel average)",
  ].join("\n");
}

const JSON_SHAPE = `Return ONLY JSON with exactly these keys:
{
  "summary": "2-3 sentences on what this specific video does",
  "hook": { "quote": "the exact opening words (first 3-5 seconds)", "at": "0:00" } or null,
  "structure": [ { "at": "m:ss", "label": "what happens in this section" } ],
  "keyPoints": [ "a key claim or story beat, quoted or closely paraphrased" ],
  "callToAction": { "quote": "the call to action as said", "at": "m:ss" } or null,
  "reasons": [ { "reason": "why it likely performed", "evidence": "the specific line, title wording, thumbnail detail or metric it rests on", "evidenceType": "transcript" | "metadata" | "inference", "confidence": "high" | "medium" | "low" } ],
  "suggestions": [ "3 tactical suggestions a creator can apply in their own video, specific to this video and niche" ],
  "verdict": "one line",
  "transcriptSummary": "what is said in the video, in order, in 4-8 sentences"
}`;

const RULES = `Rules:
- Use ONLY the evidence provided. Do not invent numbers, percentages, thresholds, benchmarks or retention data.
- Write every time or length as minutes:seconds (e.g. 1:05, 40:53). Never write raw seconds like "2453s".
- Every reason must point to concrete evidence and carry an evidenceType and a confidence.
- Suggestions must be specific to this video and niche (not generic advice like "post consistently").
- 3 to 5 reasons, exactly 3 suggestions.`;

function videoPrompt(v: InsightInput, coverage: string | null): string {
  return `You are a short-form video strategist analysing ONE real video you can watch and hear.
Facts:
${factsBlock(v, coverage)}

Watch the video. Quote the opening hook exactly as spoken (first 3-5 seconds), map the structure with approximate timestamps, quote key claims or story beats, and quote the call to action if there is one (null if none). Tie each reason to a specific transcript line, the title, the thumbnail, or a metric from the facts above.
${RULES}
${JSON_SHAPE}`;
}

function metadataPrompt(v: InsightInput): string {
  return `You are a short-form video strategist. You CANNOT watch or hear this video: you only have its facts${v.thumbnailUrl ? " and its thumbnail image" : ""}.
Facts:
${factsBlock(v, null)}

This is a LIMITED analysis. Set "hook", "callToAction" to null, "structure" to [], "transcriptSummary" to "". Never claim to know what is said in the video. evidenceType must be "metadata" or "inference" (never "transcript").
${RULES}
${JSON_SHAPE}`;
}

/* ------------------------------------------------------------------ Gemini */

type Part = Record<string, unknown>;

/**
 * Tries each model in order within one total deadline. Each model gets at most its share of the time
 * (`perModelMs`, or an equal split of what is left), so one model that hangs cannot use up the whole budget:
 * on 2026-12-05 `gemini-flash-latest` stopped answering and every "Why this worked" and pen-icon draft failed.
 * A timeout or a model-specific 400 moves straight to the next model; busy (429/5xx) retries once.
 */
async function callGemini(apiKey: string, parts: Part[], opts: { video?: boolean; timeoutMs: number; perModelMs?: number; ai?: InsightAi }): Promise<{ json: any; model: string }> {
  const ai = opts.ai || DEFAULT_AI;
  let lastError = "Gemini did not answer.";
  const deadline = Date.now() + opts.timeoutMs; // total for all models and retries
  const models = ai.models;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 3_000) throw new Error(`${lastError} (out of time)`);
      const share = Math.floor(remaining / (models.length - i));
      const slice = Math.min(remaining, Math.max(opts.perModelMs ?? 12_000, share));
      try {
        const res = await fetch(`${ai.baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: 0.4,
              responseMimeType: "application/json",
              ...(opts.video ? { mediaResolution: "MEDIA_RESOLUTION_LOW" } : {}),
            },
          }),
          signal: AbortSignal.timeout(slice),
        });
        const body: any = await res.json().catch(() => ({}));
        if (!res.ok) {
          lastError = `${model}: ${res.status} ${String(body?.error?.message || "").slice(0, 160)}`;
          // 403 = the video itself is not readable (private, region-locked): stop. 400 can be this model only
          // (an option it does not support): next model. Busy / rate limited: retry once, then next model.
          if (res.status === 403) throw Object.assign(new Error(lastError), { fatal: true });
          if (res.status === 400) break;
          continue;
        }
        const text = (body?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
        const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
        return { json, model };
      } catch (err: any) {
        if (err?.fatal) throw err;
        const timedOut = err?.name === "TimeoutError";
        lastError = `${model}: ${timedOut ? "timed out" : err?.message || "failed"}`;
        if (timedOut) break; // a model that does not answer: give the next one its turn
      }
    }
  }
  throw new Error(lastError);
}

async function thumbnailPart(url: string | null): Promise<Part | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 3_000_000) return null;
    return { inline_data: { mime_type: type.split(";")[0], data: buf.toString("base64") } };
  } catch {
    return null;
  }
}

/**
 * Builds the analysis from the strongest evidence available. Throws (never fakes) when nothing works.
 * Time budget (default 55 s, under the 60 s function limit): video pass + one retry if time allows, then metadata.
 */
export async function generateInsight(v: InsightInput, apiKey: string, budgetMs = 55_000, ai: InsightAi = DEFAULT_AI): Promise<{ insight: VideoInsight; model: string; evidenceHash: string }> {
  const started = Date.now();
  const left = () => budgetMs - (Date.now() - started);
  if (v.platform === "youtube" && /^[A-Za-z0-9_-]{6,20}$/.test(v.videoId)) {
    const long = v.durationSeconds > VIDEO_WINDOW_SECONDS;
    const coverage = long ? `the first ${formatDuration(VIDEO_WINDOW_SECONDS)} of ${formatDuration(v.durationSeconds)}` : null;
    const parts: Part[] = [
      {
        file_data: { file_uri: `https://www.youtube.com/watch?v=${v.videoId}` },
        ...(long ? { video_metadata: { start_offset: "0s", end_offset: `${VIDEO_WINDOW_SECONDS}s`, fps: 0.1 } } : { video_metadata: { fps: 0.5 } }),
      },
      { text: videoPrompt(v, coverage) },
    ];
    // One video pass over all models (each capped), always leaving time for the metadata pass below
    if (left() > 20_000) {
      try {
        const { json, model } = await callGemini(apiKey, parts, { video: true, timeoutMs: Math.min(32_000, left() - 14_000), perModelMs: 14_000, ai });
        const insight = normalizeInsight(json, "video", coverage);
        return { insight, model, evidenceHash: evidenceHash(`video|${v.videoId}|${insight.transcriptSummary}`) };
      } catch (err: any) {
        console.warn("[analysis] video pass failed:", String(err?.message || err).slice(0, 200));
      }
    }
  }
  // Metadata pass: the text models first (fast), the video model last
  const textFirst: InsightAi = { ...ai, models: [...new Set([...ai.models.slice(1), ...ai.models.slice(0, 1)])] };
  const thumb = await thumbnailPart(v.thumbnailUrl);
  const { json, model } = await callGemini(apiKey, [...(thumb ? [thumb] : []), { text: metadataPrompt(v) }], { timeoutMs: Math.max(8_000, Math.min(25_000, left() - 2_000)), perModelMs: 10_000, ai: textFirst });
  const insight = normalizeInsight(json, "metadata", null);
  return { insight, model, evidenceHash: evidenceHash(`meta|${v.videoId}|${v.title}|${v.views}|${v.likes}|${v.comments}`) };
}

/** An ORIGINAL script idea inspired by the video's structure and lessons (never its wording). */
export async function generateDraft(v: InsightInput, insight: VideoInsight, userNiche: string, apiKey: string, ai: InsightAi = DEFAULT_AI): Promise<{ draft: ScriptDraft; text: string }> {
  const prompt = `You help a creator in Cameroon/Africa write an ORIGINAL short-form video idea for the niche "${userNiche}".
Inspiration (do NOT copy its wording, examples or claims; reuse only the structure and lessons):
- Source: "${v.title}" by ${v.channel} (${v.platform}, ${formatDuration(v.durationSeconds)})
- What it does: ${insight.summary}
${insight.hook ? `- Its hook technique (do not reuse the words): ${insight.hook.quote}` : ""}
- Why it likely worked: ${insight.reasons.map((r) => r.reason).join(" | ")}
- Lessons: ${insight.suggestions.join(" | ")}

Write a fresh idea in your own words for an African audience. Return ONLY JSON:
{ "workingTitle": "...", "hook": "an original opening line (first 3 seconds)", "angle": "the unique angle in one sentence", "beats": ["4-6 main beats in order"], "callToAction": "one clear CTA" }
Rules: no invented statistics; no copying phrases from the source; times as minutes:seconds if any.`;
  const { json } = await callGemini(apiKey, [{ text: prompt }], { timeoutMs: 25_000, ai });
  const draft: ScriptDraft = {
    workingTitle: str(json?.workingTitle, 120),
    hook: str(json?.hook, 240),
    angle: str(json?.angle, 300),
    beats: (Array.isArray(json?.beats) ? json.beats : []).map((b: unknown) => str(b, 220)).filter(Boolean).slice(0, 6),
    callToAction: str(json?.callToAction, 200),
  };
  if (!draft.hook || draft.beats.length < 2) throw new Error("The draft was incomplete.");
  const text = [
    `Script idea: ${draft.workingTitle || "Untitled"}`,
    `Hook: ${draft.hook}`,
    `Angle: ${draft.angle}`,
    `Main beats:`,
    ...draft.beats.map((b, i) => `${i + 1}. ${b}`),
    `Call to action: ${draft.callToAction}`,
    ``,
    `(Inspired by the structure of "${v.title}". Write it in your own words.)`,
  ].join("\n");
  return { draft, text };
}
