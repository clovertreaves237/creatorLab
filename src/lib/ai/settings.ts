/**
 * AI address and models: defaults and validation (no server imports, so tests and the admin screen can use it).
 * The live values come from app_settings (admin portal > AI model) through src/lib/ai/config.ts.
 */
export interface AiSettings {
  /** e.g. https://generativelanguage.googleapis.com/v1beta (no trailing slash) */
  baseUrl: string;
  /** chat, scripts, sounds, topic search: tried first */
  primaryModel: string;
  /** used when the first one is busy or fails */
  fallbackModel: string;
  /** "Why this worked": must be able to read YouTube videos */
  analysisModel: string;
}

export const AI_DEFAULTS: AiSettings = {
  baseUrl: "https://generativelanguage.googleapis.com/v1beta",
  primaryModel: "gemini-3.5-flash-lite",
  fallbackModel: "gemini-flash-lite-latest",
  analysisModel: "gemini-flash-latest",
};

export const AI_SETTING_KEYS = {
  baseUrl: "ai_base_url",
  primaryModel: "ai_model_primary",
  fallbackModel: "ai_model_fallback",
  analysisModel: "ai_model_analysis",
} as const;

/** Model ids look like "gemini-3.5-flash-lite" or "models/gemini-pro": letters, digits, dots, dashes, underscores. */
export const isModelId = (v: unknown): v is string => typeof v === "string" && /^(models\/)?[A-Za-z0-9][A-Za-z0-9._-]{1,79}$/.test(v);

/**
 * The AI address: https only, a real host name (no IP addresses, no localhost, no user:password, no query string).
 * Returned without a trailing slash, or null when invalid.
 */
export function normalizeBaseUrl(v: unknown): string | null {
  if (typeof v !== "string") return null;
  let u: URL;
  try {
    u = new URL(v.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) return null;
  const host = u.hostname.toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) || host === "localhost" || /^[\d.]+$/.test(host)) return null;
  const path = u.pathname.replace(/\/+$/, "");
  return `${u.protocol}//${u.host}${path}`;
}

/** Merges stored values over the defaults, ignoring anything invalid. */
export function resolveAiSettings(stored: Record<string, unknown> | null | undefined): AiSettings {
  const s = stored || {};
  const model = (k: keyof AiSettings) => (isModelId(s[AI_SETTING_KEYS[k]]) ? String(s[AI_SETTING_KEYS[k]]).replace(/^models\//, "") : AI_DEFAULTS[k]);
  return {
    baseUrl: normalizeBaseUrl(s[AI_SETTING_KEYS.baseUrl]) || AI_DEFAULTS.baseUrl,
    primaryModel: model("primaryModel"),
    fallbackModel: model("fallbackModel"),
    analysisModel: model("analysisModel"),
  };
}

/** Models tried in order for text work (no duplicates). */
export const textModels = (s: AiSettings) => [...new Set([s.primaryModel, s.fallbackModel])];

/** Models tried in order for "Why this worked": the analysis model, then the text models. */
export const analysisModels = (s: AiSettings) => [...new Set([s.analysisModel, s.primaryModel, s.fallbackModel])];

/** The endpoint for one model (Gemini API format). */
export function modelUrl(s: Pick<AiSettings, "baseUrl">, model: string, key: string, stream = false): string {
  const action = stream ? "streamGenerateContent?alt=sse&" : "generateContent?";
  return `${s.baseUrl}/models/${encodeURIComponent(model)}:${action}key=${encodeURIComponent(key)}`;
}
