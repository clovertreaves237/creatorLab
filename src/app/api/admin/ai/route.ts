import { NextRequest, NextResponse } from "next/server";
import { requireRole, hasRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import {
  AI_DEFAULTS,
  AI_SETTING_KEYS,
  clearAiSettingsCache,
  getAiSettings,
  isModelId,
  modelUrl,
  normalizeBaseUrl,
  type AiSettings,
} from "@/lib/ai/config";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const apiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
const notReady = (m: string) => /ai_settings|could not find the function|schema cache/i.test(m);

/** Sends one tiny request to a model at an address. Never returns the key or the full URL. */
async function testModel(baseUrl: string, model: string, key: string): Promise<{ ok: boolean; ms: number; message: string }> {
  const started = Date.now();
  try {
    const res = await fetch(modelUrl({ baseUrl }, model, key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with the single word: ready" }] }], generationConfig: { maxOutputTokens: 8 } }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = await res.json().catch(() => null);
    const text = j?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (res.ok && typeof text === "string") return { ok: true, ms: Date.now() - started, message: "Answered." };
    const why = j?.error?.message ? String(j.error.message).replace(key, "***").slice(0, 200) : `HTTP ${res.status}`;
    return { ok: false, ms: Date.now() - started, message: res.ok ? "Answered, but not in the expected (Gemini API) format." : why };
  } catch (e: any) {
    return { ok: false, ms: Date.now() - started, message: e?.name === "TimeoutError" ? "No answer within 20 seconds." : "Could not reach this address." };
  }
}

/** Model names the address offers (Gemini API ListModels), for the dropdown. */
async function listModels(baseUrl: string, key: string): Promise<string[]> {
  try {
    const res = await fetch(`${baseUrl}/models?key=${encodeURIComponent(key)}&pageSize=200`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return [];
    const j = await res.json();
    return (Array.isArray(j?.models) ? j.models : [])
      .filter((m: any) => !Array.isArray(m?.supportedGenerationMethods) || m.supportedGenerationMethods.includes("generateContent"))
      .map((m: any) => String(m?.name || "").replace(/^models\//, ""))
      .filter(isModelId)
      .slice(0, 150);
  } catch {
    return [];
  }
}

/**
 * Admin portal > AI model (migration 17). The API key itself is never shown or stored here.
 * GET                                   current address and models (and which are the defaults)
 * POST  { baseUrl?, models?: string[] } test a connection (a new address: super admin only), list available models
 * PATCH { baseUrl?, primaryModel, fallbackModel, analysisModel }   save, only after the new values answered a test
 * DELETE                                back to the defaults (the address: super admin only)
 */
export async function GET() {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db.rpc("ai_settings");
  const stored = (error ? {} : data || {}) as Record<string, unknown>;
  clearAiSettingsCache();
  const current = await getAiSettings();
  const key = apiKey();
  return NextResponse.json({
    current,
    defaults: AI_DEFAULTS,
    stored: Object.fromEntries(Object.entries(AI_SETTING_KEYS).map(([k, dbKey]) => [k, dbKey in stored])),
    ready: !error,
    setupMessage: error && notReady(error.message) ? "Apply supabase/migrations/20261210000001_ai_settings.sql to change these from here." : null,
    keyConfigured: Boolean(key),
    keyHint: key ? `${key.slice(0, 4)}…${key.slice(-4)}` : null,
    canChangeAddress: hasRole(gate.account.role, "super_admin"),
  });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const key = apiKey();
  if (!key) return NextResponse.json({ error: "No AI API key on the server (GEMINI_API_KEY)." }, { status: 400 });
  const body = await request.json().catch(() => ({}));
  const current = await getAiSettings();
  const baseUrl = body?.baseUrl ? normalizeBaseUrl(body.baseUrl) : current.baseUrl;
  if (!baseUrl) return NextResponse.json({ error: "The address must start with https:// and use a real domain name." }, { status: 400 });
  if (baseUrl !== current.baseUrl && !hasRole(gate.account.role, "super_admin")) {
    return NextResponse.json({ error: "Only the super admin can test or change the AI address (the server's secret key is sent to it)." }, { status: 403 });
  }
  const models: string[] = (Array.isArray(body?.models) ? body.models : [current.primaryModel]).filter(isModelId).slice(0, 3);
  if (!models.length) return NextResponse.json({ error: "Enter a model name." }, { status: 400 });
  const [available, ...results] = await Promise.all([listModels(baseUrl, key), ...models.map((m) => testModel(baseUrl, m, key))]);
  return NextResponse.json({ baseUrl, available, results: models.map((m, i) => ({ model: m, ...results[i] })) });
}

export async function PATCH(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const key = apiKey();
  if (!key) return NextResponse.json({ error: "No AI API key on the server (GEMINI_API_KEY)." }, { status: 400 });
  const body = await request.json().catch(() => ({}));
  const current = await getAiSettings();

  const next: AiSettings = {
    baseUrl: body?.baseUrl ? normalizeBaseUrl(body.baseUrl) || "" : current.baseUrl,
    primaryModel: String(body?.primaryModel || "").replace(/^models\//, ""),
    fallbackModel: String(body?.fallbackModel || "").replace(/^models\//, ""),
    analysisModel: String(body?.analysisModel || "").replace(/^models\//, ""),
  };
  if (!next.baseUrl) return NextResponse.json({ error: "The address must start with https:// and use a real domain name." }, { status: 400 });
  for (const k of ["primaryModel", "fallbackModel", "analysisModel"] as const) {
    if (!isModelId(next[k])) return NextResponse.json({ error: "Model names use letters, numbers, dots and dashes only." }, { status: 400 });
  }
  const addressChanged = next.baseUrl !== current.baseUrl;
  if (addressChanged && !hasRole(gate.account.role, "super_admin")) {
    return NextResponse.json({ error: "Only the super admin can change the AI address." }, { status: 403 });
  }

  // Nothing is saved unless every changed model answers at the (new) address
  const toTest = [...new Set([next.primaryModel, next.fallbackModel, next.analysisModel])].filter(
    (m) => addressChanged || ![current.primaryModel, current.fallbackModel, current.analysisModel].includes(m)
  );
  if (toTest.length) {
    const results = await Promise.all(toTest.map((m) => testModel(next.baseUrl, m, key)));
    const failed = results.map((r, i) => ({ model: toTest[i], ...r })).filter((r) => !r.ok);
    if (failed.length) {
      return NextResponse.json({ error: `Not saved: ${failed.map((f) => `${f.model}: ${f.message}`).join(" · ")}`, failed }, { status: 400 });
    }
  }

  const db = await createClient();
  const now = new Date().toISOString();
  const rows = (Object.keys(AI_SETTING_KEYS) as Array<keyof AiSettings>)
    .filter((k) => next[k] !== current[k])
    .map((k) => ({ key: AI_SETTING_KEYS[k], value: next[k], updated_by: gate.account.userId, updated_at: now }));
  if (!rows.length) return NextResponse.json({ saved: false, message: "Nothing changed.", current });
  const { error } = await db.from("app_settings").upsert(rows);
  if (error) {
    return NextResponse.json({ error: notReady(error.message) ? "Apply migration 17 first." : /super admin/i.test(error.message) ? "Only the super admin can change the AI address." : "Could not save." }, { status: 400 });
  }
  await db.from("audit_log").insert({
    actor_id: gate.account.userId,
    action: "ai_settings_changed",
    target: rows.map((r) => r.key).join(","),
    details: { from: current, to: next },
  });
  clearAiSettingsCache();
  return NextResponse.json({ saved: true, current: await getAiSettings() });
}

export async function DELETE() {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const superAdmin = hasRole(gate.account.role, "super_admin");
  const keys = Object.values(AI_SETTING_KEYS).filter((k) => superAdmin || k !== AI_SETTING_KEYS.baseUrl);
  const db = await createClient();
  const { error } = await db.from("app_settings").delete().in("key", keys);
  if (error) return NextResponse.json({ error: "Could not reset." }, { status: 400 });
  await db.from("audit_log").insert({ actor_id: gate.account.userId, action: "ai_settings_reset", target: keys.join(","), details: { to: AI_DEFAULTS } });
  clearAiSettingsCache();
  return NextResponse.json({ reset: true, current: await getAiSettings(), addressKept: !superAdmin });
}
