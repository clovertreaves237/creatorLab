import "server-only";

/**
 * Small Gemini client for the Creator Engine chat (replies, intent, summaries, long-script sections).
 * Same models and fall-back order as the script writer (src/lib/scripts/gemini.ts). Key from the server only.
 */
export const CHAT_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
const FIRST_TOKEN_TIMEOUT_MS = 20_000;
const STALL_MS = 25_000;

export type Turn = { role: "user" | "model"; text: string };

export function geminiKey(): string | null {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || null;
}

function body(system: string, turns: Turn[], opts: { json?: boolean; maxTokens?: number; temperature?: number; schema?: unknown }) {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: {
      temperature: opts.temperature ?? 0.7,
      maxOutputTokens: opts.maxTokens ?? 1024,
      ...(opts.json ? { responseMimeType: "application/json", ...(opts.schema ? { responseSchema: opts.schema } : {}) } : {}),
    },
  });
}

export class LlmError extends Error {
  rateLimited: boolean;
  retryAfterSeconds: number | null = null;
  constructor(message: string, rateLimited = false) {
    super(message);
    this.rateLimited = rateLimited;
  }
}

/** One full answer (no streaming). Tries each model once. */
/**
 * One full answer (no streaming). Tries each model once. With retryRateLimit, a per-minute limit (HTTP 429)
 * waits for Gemini's suggested delay (max 35 s, at most twice) instead of failing (long scripts make many calls).
 */
export async function complete(
  system: string,
  turns: Turn[],
  opts: { json?: boolean; maxTokens?: number; temperature?: number; schema?: unknown; signal?: AbortSignal; timeoutMs?: number; retryRateLimit?: boolean } = {}
): Promise<string> {
  for (let wait = 0; ; wait++) {
    try {
      return await completeOnce(system, turns, opts);
    } catch (e) {
      if (!(e instanceof LlmError) || !e.rateLimited || !opts.retryRateLimit || wait >= 2 || opts.signal?.aborted) throw e;
      const delay = Math.min(35_000, (e.retryAfterSeconds || 20) * 1000 + 1000);
      console.warn(`[chat-llm] rate limited, waiting ${Math.round(delay / 1000)}s`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

async function completeOnce(
  system: string,
  turns: Turn[],
  opts: { json?: boolean; maxTokens?: number; temperature?: number; schema?: unknown; signal?: AbortSignal; timeoutMs?: number }
): Promise<string> {
  const key = geminiKey();
  if (!key) throw new LlmError("The AI service is not configured on the server.");
  let last = "";
  let rateLimited = false;
  let retryAfter = 0;
  for (const model of CHAT_MODELS) {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onAbort);
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30_000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body(system, turns, opts),
        signal: controller.signal,
      });
      if (!res.ok) {
        if (res.status === 429) {
          rateLimited = true;
          const m = (await res.text().catch(() => "")).match(/"retryDelay":\s*"(\d+)s"/);
          if (m) retryAfter = Math.max(retryAfter, Number(m[1]));
        }
        last = `${model}: HTTP ${res.status}`;
        continue;
      }
      const json = await res.json();
      const text: string = json?.candidates?.[0]?.content?.parts?.map((p: any) => (p.thought ? "" : p.text || "")).join("") || "";
      if (text.trim()) return text;
      last = `${model}: empty answer`;
    } catch (e: any) {
      if (opts.signal?.aborted) throw new LlmError("Stopped.");
      last = `${model}: ${controller.signal.aborted ? "no response in time" : e?.message || e}`;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }
  console.warn("[chat-llm] all models failed:", last);
  const err = new LlmError(
    rateLimited ? "The AI is at its per-minute limit. Please wait about a minute and try again." : "The AI is not responding right now. Please try again in a moment.",
    rateLimited
  );
  err.retryAfterSeconds = retryAfter || null;
  throw err;
}

/** Streams an answer as text chunks. Falls back to the next model only if nothing was written yet. */
export async function* stream(
  system: string,
  turns: Turn[],
  opts: { maxTokens?: number; temperature?: number; signal?: AbortSignal } = {}
): AsyncGenerator<string, string> {
  const key = geminiKey();
  if (!key) throw new LlmError("The AI service is not configured on the server.");
  let written = "";
  let last = "";
  let rateLimited = false;
  for (const model of CHAT_MODELS) {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onAbort);
    let timer = setTimeout(() => controller.abort(), FIRST_TOKEN_TIMEOUT_MS);
    let finish = "";
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body(system, turns, opts),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        if (res.status === 429) rateLimited = true;
        last = `${model}: HTTP ${res.status}`;
        continue;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true }).replace(/\r/g, "");
        let sep: number;
        while ((sep = buf.indexOf("\n\n")) >= 0) {
          const data = buf.slice(0, sep).replace(/^data:\s*/, "");
          buf = buf.slice(sep + 2);
          if (!data) continue;
          let json: any;
          try {
            json = JSON.parse(data);
          } catch {
            continue;
          }
          const cand = json?.candidates?.[0];
          const chunk: string = cand?.content?.parts?.map((p: any) => (p.thought ? "" : p.text || "")).join("") || "";
          if (chunk) {
            clearTimeout(timer);
            timer = setTimeout(() => controller.abort(), STALL_MS);
            written += chunk;
            yield chunk;
          }
          if (cand?.finishReason) finish = cand.finishReason;
        }
      }
      if (written && (finish === "STOP" || finish === "MAX_TOKENS" || !finish)) return written;
      last = `${model}: stopped (${finish || "no finish"})`;
    } catch (e: any) {
      if (opts.signal?.aborted) throw new LlmError("Stopped.");
      last = `${model}: ${controller.signal.aborted ? "no response in time" : e?.message || e}`;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
    if (written) break; // never restart an answer that is already on screen
  }
  if (written) return written;
  console.warn("[chat-llm] stream failed:", last);
  throw new LlmError(
    rateLimited ? "The AI is at its per-minute limit. Please wait about a minute and try again." : "The AI is not responding right now. Please try again in a moment.",
    rateLimited
  );
}

/** Parses a JSON answer, tolerating ```json fences. */
export function parseJson<T>(text: string): T | null {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as T;
    } catch {
      return null;
    }
  }
}
