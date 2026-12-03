/**
 * Intent detection for the Creator Engine (Phase 2).
 *   script   -> write (or revise) a timed script
 *   chat     -> answer conversationally and briefly
 *   clarify  -> ask ONE short question first
 * When unsure: clarify, never guess.
 *
 * Two layers: fast rules (no AI call) for the obvious cases, then a small Gemini classification.
 * If the AI call fails, the rules decide. The rule layer is pure so it can be unit tested.
 */
import { durationFromText } from "./config.ts";

export type Intent = "script" | "chat" | "clarify";

export interface IntentResult {
  intent: Intent;
  /** What the script is about (script only). */
  topic: string | null;
  /** A length the user typed in the message, in seconds. */
  durationSeconds: number | null;
  /** The one clarifying question (clarify only). */
  question: string | null;
  /** True when the user asks to change the previous script. */
  revision: boolean;
  source: "rules" | "ai";
}

const SCRIPT_VERB = /\b(write|create|make|generate|draft|give me|need|want|prepare|produce|do)\b/;
const SCRIPT_NOUN = /\b(script|scripts|voice ?over|vo|video|reel|short|tiktok|youtube short|ad)\b/;
const EXPLICIT_SCRIPT = /\b(write|create|make|generate|draft|give me|prepare)\b[^.?!]{0,60}\bscript\b|\bscript\s+(for|about|on|that|to)\b/;
const REVISION = /\b(shorter|longer|punchier|simpler|rewrite|redo|again|another (version|one|take)|change (the )?(hook|ending|cta|tone|intro|opening)|make it|more (casual|formal|funny|energetic|emotional|direct)|less (formal|salesy)|in (french|english|pidgin)|translate|tweak|edit (it|this|the script)|fix (it|the))\b/;
const SMALL_TALK = /^(hi|hello|hey|yo|good (morning|afternoon|evening)|thanks|thank you|thx|ok|okay|cool|great|nice|awesome|perfect|bye)\b[\s!.]*$/;
const QUESTION_START = /^(what|why|how|when|where|which|who|can|could|should|would|is|are|do|does|did|will|tips|explain|tell me|help me understand)\b/;

export function normalize(text: string): string {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

const LEAD_IN = /^(please\s+)?((can|could|would) you\s+)?(please\s+)?(write|create|make|generate|draft|give me|prepare|do)\s+(me\s+)?(a|an|the|my)?\s*/i;
const LENGTH_WORDS = /\b\d+(\.\d+)?\s*-?\s*(seconds?|secs?|s|minutes?|mins?|m)\b(\s+long)?/gi;

/** Topic guess from an explicit request ("write a 60s script about X for Y" -> "X for Y"). Null if none. */
export function topicFromRequest(text: string): string | null {
  const t = text.trim().replace(/\s+/g, " ").replace(/[.?!]+$/, "");
  const about = t.match(/\b(?:about|on|regarding|promoting|explaining|for)\s+(.{3,160})/i);
  let raw = about
    ? about[1]
    : t.replace(LEAD_IN, "").replace(LENGTH_WORDS, "").replace(/^\s*(short|video|new|quick)?\s*(video\s+)?script\s*/i, "");
  raw = raw.replace(LENGTH_WORDS, "").replace(/\s+/g, " ").trim();
  if (raw.length < 3 || /^(a |an |the |my )?(short |video |new )?script$/i.test(raw)) return null;
  return raw.slice(0, 120);
}

const ASKS_FOR_IDEAS = /\b(ideas?|tips|titles?|angles?|feedback|review|examples?|hooks)\b/;

/**
 * Rules layer. Returns a result only when the case is obvious; null = ask the AI.
 * `lastReplyWasScript`: the previous CreatorLab message in this chat was a script.
 */
export function classifyByRules(message: string, lastReplyWasScript: boolean): IntentResult | null {
  const t = normalize(message);
  const durationSeconds = durationFromText(t);
  const base = { durationSeconds, source: "rules" as const };
  if (!t) return { intent: "clarify", topic: null, question: "What would you like to make today?", revision: false, ...base };

  if (SMALL_TALK.test(t)) return { intent: "chat", topic: null, question: null, revision: false, ...base };

  if (lastReplyWasScript && REVISION.test(t) && t.split(" ").length <= 25) {
    return { intent: "script", topic: null, question: null, revision: true, ...base };
  }

  if (EXPLICIT_SCRIPT.test(t) && !ASKS_FOR_IDEAS.test(t)) {
    const topic = topicFromRequest(message);
    // "write a script" with nothing about what -> one question
    if (!topic) {
      return {
        intent: "clarify",
        topic: null,
        question: "Happy to write it. What is the video about, and who is it for?",
        revision: false,
        ...base,
      };
    }
    return { intent: "script", topic, question: null, revision: false, ...base };
  }

  // A question that never mentions making a script -> conversation
  if ((t.endsWith("?") || QUESTION_START.test(t)) && !SCRIPT_NOUN.test(t)) {
    return { intent: "chat", topic: null, question: null, revision: false, ...base };
  }

  // One or two words, no verb: too little to act on
  if (t.split(" ").length <= 2 && !SCRIPT_VERB.test(t) && !lastReplyWasScript) {
    return {
      intent: "clarify",
      topic: null,
      question: `Do you want a script about "${message.trim().slice(0, 60)}", or ideas and advice on it first?`,
      revision: false,
      ...base,
    };
  }
  return null;
}

export const INTENT_SCHEMA = {
  type: "OBJECT",
  properties: {
    intent: { type: "STRING", enum: ["script", "chat", "clarify"] },
    topic: { type: "STRING", nullable: true },
    duration_seconds: { type: "INTEGER", nullable: true },
    question: { type: "STRING", nullable: true },
    revision: { type: "BOOLEAN" },
  },
  required: ["intent", "revision"],
};

export const INTENT_SYSTEM = `You route messages inside CreatorLab's Creator Engine, a tool that writes timed short-form video scripts and gives creator advice.
Classify ONLY the user's latest message, using the earlier messages for context. Answer with JSON.

intent:
- "script": the user clearly wants a script written now, or wants the previous script changed (shorter, new hook, other tone, translate...). For a change, set revision=true.
- "chat": a question, advice, ideas, feedback, small talk, or anything that is not a request to write a script now. Asking for IDEAS or HOOKS (not a full script) is "chat".
- "clarify": it could be a script request but key facts are missing or it is ambiguous (no subject, unclear what they want). When unsure between script and anything else, choose "clarify".

topic: for "script", a short title of what the script is about (from the message and the chat), else null.
duration_seconds: only if the latest message states a length (e.g. "5 minute script" = 300), else null.
question: for "clarify", ONE short, friendly question that gets the missing fact (max 25 words), in the same language as the user's message, else null.`;

export function fromAiJson(j: any, message: string): IntentResult | null {
  if (!j || !["script", "chat", "clarify"].includes(j.intent)) return null;
  const durationSeconds = Number.isFinite(j.duration_seconds) && j.duration_seconds > 0 ? Math.round(j.duration_seconds) : durationFromText(message);
  const question = j.intent === "clarify" ? String(j.question || "").trim().slice(0, 240) || "Could you tell me a bit more about what you want to make?" : null;
  return {
    intent: j.intent,
    topic: j.intent === "script" ? (String(j.topic || "").trim().slice(0, 120) || topicFromRequest(message)) : null,
    durationSeconds,
    question,
    revision: Boolean(j.revision) && j.intent === "script",
    source: "ai",
  };
}

/** Used when the AI cannot be reached and the rules had no clear answer: ask. */
export function fallbackIntent(message: string): IntentResult {
  return {
    intent: "clarify",
    topic: null,
    durationSeconds: durationFromText(message),
    question: "Do you want me to write a script about this, or talk it through first?",
    revision: false,
    source: "rules",
  };
}
