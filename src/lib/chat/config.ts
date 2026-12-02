/**
 * Creator Engine chat settings (Phase 2). Pure values and helpers, safe on the server and in the browser.
 * Change limits here; nothing else hard-codes them.
 */

/** A chat ends at whichever comes first. A warning shows at WARN_RATIO of either. */
export const CHAT_LIMITS = {
  maxMessages: 40, // user + CreatorLab messages
  maxTokens: 60_000, // rough estimate of everything in the chat (characters / 4)
  warnRatio: 0.8,
} as const;

/** Script length. Short scripts use the original one-pass writer; longer ones are written section by section. */
export const DURATION = {
  minSeconds: 15,
  maxSeconds: 30 * 60, // 30 minutes
  defaultSeconds: 60,
  presets: [30, 60, 90, 120, 300] as const,
  /** Up to this length the script is written in one pass (the original, tuned writer). */
  onePassMaxSeconds: 180,
} as const;

/** Spoken pace: 140 to 160 words a minute, aiming at 150. */
export const WPM = { min: 140, target: 150, max: 160 } as const;

export const MAX_MESSAGE_CHARS = 5000;

export function estimateTokens(text: string): number {
  return Math.ceil((text || "").length / 4);
}

export interface ChatUsage {
  messages: number;
  tokens: number;
}

/** 0..1, the larger of the two limits used. */
export function chatUsageRatio(u: ChatUsage): number {
  return Math.max(u.messages / CHAT_LIMITS.maxMessages, u.tokens / CHAT_LIMITS.maxTokens);
}

export function chatLimitState(u: ChatUsage): "ok" | "warn" | "full" {
  const r = chatUsageRatio(u);
  if (r >= 1) return "full";
  if (r >= CHAT_LIMITS.warnRatio) return "warn";
  return "ok";
}

export function clampDuration(seconds: number): number {
  if (!Number.isFinite(seconds)) return DURATION.defaultSeconds;
  return Math.min(DURATION.maxSeconds, Math.max(DURATION.minSeconds, Math.round(seconds)));
}

/**
 * Reads a typed duration: "45", "45s", "90 sec", "2m", "2 min", "1.5 minutes", "1:30", "15 minutes".
 * A bare number is seconds. Returns null when it cannot be read.
 */
export function parseDurationInput(raw: string): number | null {
  const s = (raw || "").trim().toLowerCase().replace(",", ".");
  if (!s) return null;
  const clock = s.match(/^(\d{1,2}):([0-5]\d)$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hour|hours)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const unit = m[2] || "s";
  if (unit.startsWith("h")) return Math.round(n * 3600);
  if (unit.startsWith("m")) return Math.round(n * 60);
  return Math.round(n);
}

/** Finds a length written inside a message ("a 5 minute script", "90-second video", "15min"). */
export function durationFromText(text: string): number | null {
  const t = (text || "").toLowerCase();
  const m = t.match(/(\d+(?:\.\d+)?)\s*-?\s*(seconds?|secs?|s\b|minutes?|mins?|m\b)/);
  if (!m) return null;
  return parseDurationInput(`${m[1]} ${m[2].replace(/\b(s|m)\b/, (x) => (x === "s" ? "sec" : "min"))}`);
}

export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}m ${r}s` : `${m} min`;
}

/** Words for a length at the target pace, and the accepted range. */
export function wordBudget(seconds: number): { target: number; min: number; max: number } {
  const minutes = seconds / 60;
  return { target: Math.round(minutes * WPM.target), min: Math.round(minutes * WPM.min), max: Math.round(minutes * WPM.max) };
}

/** Spoken runtime of a word count at the target pace. */
export function runtimeSeconds(words: number): number {
  return Math.round((words / WPM.target) * 60);
}

/** Counts spoken words, ignoring "[0:00 - 0:03] Hook:" labels. */
export function spokenWordCount(script: string): number {
  return (script || "")
    .replace(/\[\d+:\d+(?::\d+)?\s*-\s*\d+:\d+(?::\d+)?\][^:\n]*:/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

/** m:ss (or h:mm:ss past an hour) for timing marks. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
}
