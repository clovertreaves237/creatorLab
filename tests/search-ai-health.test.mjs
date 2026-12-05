import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** 2026-12-05: niche-anchored search, Gemini models that hang, server key status for admins. */
const N = await import("../src/lib/search/niche-query.ts");
const read = (f) => fs.readFileSync(f, "utf8");

test("Search, AI time limits, server key status", async (t) => {
  await t.test("1. The Creator Engine search icon stays in the user's niche", () => {
    const a = N.nicheQuery("Write a 60 second script on how I grow on TikTok as a beginner", "content-creation");
    assert.deepEqual(a.keywords, ["grow", "tiktok"], "request words removed");
    assert.match(a.q, /content creator\|youtuber\|tiktok creator$/, "niche anchor always included");
    assert.equal(N.nicheQuery("", "tech-news").q, "tech news|AI|technology trends");
    assert.equal(N.nicheQuery("pricing", "branding-marketing").q, "pricing marketing|branding");
    for (const id of ["branding-marketing", "content-creation", "tech-news", "faceless-content", "startups-founders"]) assert.ok(N.NICHE_SEARCH[id], id);
    assert.equal(N.belongsToNiche("Cute cat compilation", "branding-marketing", []), false, "off-niche results dropped");
    assert.equal(N.belongsToNiche("How Nike builds its brand", "branding-marketing", []), true);
    assert.equal(N.belongsToNiche("said ok", "tech-news", []), false, "'ai' only matches the whole word");
    assert.equal(N.belongsToNiche("New AI phone", "tech-news", []), true);
    const engine = read("src/lib/search/engine.ts");
    assert.match(engine, /const \{ q, keywords \} = nicheQuery\(typed, nicheId\)/);
    assert.match(engine, /belongsToNiche\(`\$\{seed\.title\} \$\{seed\.snippet\} \$\{seed\.sourceName\}`, nicheId, keywords\)/);
  });

  await t.test("2. A Gemini model that hangs cannot use up 'Why this worked' or the pen-icon draft", () => {
    const core = read("src/lib/analysis/insight-core.ts");
    assert.match(core, /const slice = Math\.min\(remaining, Math\.max\(opts\.perModelMs \?\? 12_000, share\)\)/);
    assert.match(core, /signal: AbortSignal\.timeout\(slice\)/);
    assert.match(core, /if \(timedOut\) break;/, "a model that does not answer gives the next one its turn");
    assert.match(core, /models: \[\.\.\.new Set\(\[\.\.\.ai\.models\.slice\(1\), \.\.\.ai\.models\.slice\(0, 1\)\]\)\]/, "metadata pass: fast text models first");
    assert.match(core, /timeoutMs: Math\.min\(32_000, left\(\) - 14_000\)/, "the video pass always leaves time for the metadata pass");
  });

  await t.test("3. Admins see whether the server database key works (never the key itself)", () => {
    const api = read("src/app/api/admin/health/route.ts");
    assert.match(api, /requireRole\("admin"\)/);
    assert.doesNotMatch(api, /SUPABASE_SERVICE_ROLE_KEY\s*\)/);
    assert.match(api, /serviceKey = "rejected"/);
    assert.match(read("src/app/(hidden)/admin/page.tsx"), /<ServiceKeyStatus \/>/);
  });
});
