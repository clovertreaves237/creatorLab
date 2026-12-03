import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Admin portal > AI model & key: the AI address and models are settings, not code (migration 17). */
const read = (f) => fs.readFileSync(f, "utf8");
const A = await import("../src/lib/ai/settings.ts");
const sql = read("supabase/migrations/20261210000001_ai_settings.sql");

test("AI address and models", async (t) => {
  await t.test("1. The address must be https on a real domain (no IPs, localhost, passwords or query strings)", () => {
    assert.equal(A.normalizeBaseUrl("https://generativelanguage.googleapis.com/v1beta/"), "https://generativelanguage.googleapis.com/v1beta");
    assert.equal(A.normalizeBaseUrl("https://eu-ai.example.com/v2"), "https://eu-ai.example.com/v2");
    for (const bad of ["http://generativelanguage.googleapis.com/v1beta", "https://127.0.0.1/v1", "https://localhost/v1", "https://user:pw@example.com/v1", "https://example.com/v1?key=x", "javascript:alert(1)", "", 42]) {
      assert.equal(A.normalizeBaseUrl(bad), null, String(bad));
    }
  });

  await t.test("2. Stored values win; anything invalid or missing falls back to the defaults", () => {
    assert.deepEqual(A.resolveAiSettings(null), A.AI_DEFAULTS);
    const s = A.resolveAiSettings({ ai_model_primary: "gemini-9-pro", ai_model_fallback: "bad model!", ai_base_url: "http://insecure.example.com" });
    assert.equal(s.primaryModel, "gemini-9-pro");
    assert.equal(s.fallbackModel, A.AI_DEFAULTS.fallbackModel);
    assert.equal(s.baseUrl, A.AI_DEFAULTS.baseUrl);
    assert.equal(A.resolveAiSettings({ ai_model_analysis: "models/gemini-x" }).analysisModel, "gemini-x");
    assert.deepEqual(A.textModels({ ...A.AI_DEFAULTS, fallbackModel: A.AI_DEFAULTS.primaryModel }), [A.AI_DEFAULTS.primaryModel]);
    assert.equal(
      A.modelUrl({ baseUrl: "https://x.example.com/v1" }, "m-1", "k y", true),
      "https://x.example.com/v1/models/m-1:streamGenerateContent?alt=sse&key=k%20y"
    );
  });

  await t.test("3. Every AI call uses the settings: no address or model left in the code paths", () => {
    for (const f of ["src/lib/chat/llm.ts", "src/lib/scripts/gemini.ts", "src/lib/sound/compose.ts", "src/lib/search/engine.ts", "src/app/api/admin/gemini/route.ts"]) {
      const s = read(f);
      assert.doesNotMatch(s, /generativelanguage\.googleapis\.com/, `${f} still has the address`);
      assert.doesNotMatch(s, /"gemini-[\w.-]+"/, `${f} still names a model`);
      assert.match(s, /getAiSettings\(\)/, f);
    }
    assert.match(read("src/lib/analysis/insight-server.ts"), /generateInsight\(facts, apiKey, opts\.budgetMs, \{ baseUrl: ai\.baseUrl, models: analysisModels\(ai\) \}\)/);
  });

  await t.test("4. Only the super admin can change the address, enforced in the database; the key is never stored", () => {
    assert.match(sql, /if coalesce\(new\.key, old\.key\) = 'ai_base_url' and not public\.is_super_admin\(\) then/);
    assert.match(sql, /grant execute on function public\.ai_settings\(\) to anon, authenticated;/);
    assert.doesNotMatch(sql, /'ai_api_key'|api_key text|insert into public\.app_settings/i, "the key is never written to the database");
    assert.doesNotMatch(sql, /drop table|drop column|truncate/i);
  });

  await t.test("5. The admin API: admins only, address super admin only, test before save, audited, key never returned", () => {
    const api = read("src/app/api/admin/ai/route.ts");
    assert.equal((api.match(/requireRole\("admin"\)/g) || []).length, 4);
    assert.match(api, /addressChanged && !hasRole\(gate\.account\.role, "super_admin"\)/);
    assert.match(api, /Not saved: /, "nothing is saved unless the new values answered");
    assert.match(api, /action: "ai_settings_changed"/);
    assert.match(api, /replace\(key, "\*\*\*"\)/, "error text never echoes the key");
    assert.match(api, /keyHint: key \? `\$\{key\.slice\(0, 4\)\}…\$\{key\.slice\(-4\)\}` : null/, "only a masked hint of the key");
    assert.match(read("src/components/admin/AiModelPanel.tsx"), /Test and save/);
  });
});
