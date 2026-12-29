import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/**
 * Phase 1: payments paused behind PAYMENTS_ENABLED (PAYMENTS_README.md).
 * With the flag off (the default) every user sees all content, no payment code runs on user paths,
 * and the payment routes/pages are unreachable. Payment code, tables and the webhook are kept.
 */
const read = (f) => fs.readFileSync(f, "utf8");
const O = await import("../src/lib/outliers/shape.ts");

test("Payments paused (PAYMENTS_ENABLED off)", async (t) => {
  await t.test("1. The flag is off unless PAYMENTS_ENABLED is exactly 'true'", async () => {
    const F = await import("../src/lib/payments/flag.ts");
    const saved = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
    try {
      delete process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
      assert.equal(F.paymentsEnabled(), false);
      process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = "false";
      assert.equal(F.paymentsEnabled(), false);
      process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = "TRUE";
      assert.equal(F.paymentsEnabled(), false);
      process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = "true";
      assert.equal(F.paymentsEnabled(), true);
    } finally {
      if (saved === undefined) delete process.env.NEXT_PUBLIC_PAYMENTS_ENABLED;
      else process.env.NEXT_PUBLIC_PAYMENTS_ENABLED = saved;
    }
    const cfg = read("next.config.ts");
    assert.match(cfg, /NEXT_PUBLIC_PAYMENTS_ENABLED: process\.env\.PAYMENTS_ENABLED === "true" \? "true" : "false"/);
  });

  await t.test("2. Unlocked outliers: every card is sent in full, nothing locked", () => {
    const ranked = [1, 2, 3, 4, 5].map((n) => ({ id: `c${n}`, platform: "youtube", videos: [] }));
    const cards = O.lockOutliers(ranked, true, "youtube");
    assert.equal(cards.length, 5);
    assert.ok(cards.every((c) => c.locked === false && c.id), "no placeholders while unlocked");
    const route = ["src/app/api/outliers/route.ts", "src/lib/outliers/server.ts"].map((f) => fs.readFileSync(f, "utf8")).join("\n");
    assert.match(route, /const unlocked = !paymentsEnabled\(\) \|\| plan !== "free";/);
    assert.match(route, /paymentsEnabled\(\)\s*\?\s*getPlan\(/, "no plan lookup while paused");
  });

  await t.test("3. No server route filters content by paid status while paused", () => {
    for (const f of ["src/app/api/video-analysis/route.ts", "src/app/api/video-draft/route.ts"]) {
      assert.match(read(f), /if \(paymentsEnabled\(\)\) \{\s+const \{ plan \} = await getPlan/, f);
    }
    assert.match(read("src/lib/analysis/insight-server.ts"), /if \(!paymentsEnabled\(\) \|\| plan !== "free"\) return true;/);
    const profile = read("src/app/api/profile/route.ts");
    assert.match(profile, /let plan: string = OPEN_PLAN;\s+if \(paymentsEnabled\(\)\)/);
    assert.match(read("src/app/api/me/route.ts"), /paymentsEnabled\(\) \? await getPlan\(.*\) : OPEN_PLAN/);
    assert.match(read("src/app/api/sound/compose/route.ts"), /paymentsEnabled\(\)\s*\? await getPlan/);
  });

  await t.test("4. Script generation: fair-use limit only, no plan/payment code on the paused path", () => {
    const route = read("src/app/api/scripts/generate/route.ts");
    const paused = route.slice(route.indexOf("if (!paymentsEnabled()) {"), route.indexOf("} else {", route.indexOf("if (!paymentsEnabled()) {")));
    assert.ok(paused.length > 100, "paused branch exists");
    assert.match(paused, /getOpenAllowance\(/);
    assert.match(paused, /reserveOpenSlot\(/);
    assert.doesNotMatch(paused, /getAllowance\(|settlePendingPayments|reserveScriptSlot|getPlan/);
    const limits = read("src/lib/scripts/limits.ts");
    assert.match(limits, /DEFAULT_OPEN_DAILY_LIMIT = 20/);
    assert.match(limits, /hasRole\(role, "admin"\) \|\| limit === 0/, "admins and 0 = unlimited");
    assert.match(read("src/app/api/admin/settings/route.ts"), /\[OPEN_LIMIT_KEY\]: isValidOpenLimit/, "admin can change the limit");
  });

  await t.test("5. Payment routes answer 404; billing pages redirect; the webhook keeps recording in-flight payments", () => {
    for (const f of ["src/app/api/billing/route.ts", "src/app/api/plans/route.ts", "src/app/api/payments/checkout/route.ts", "src/app/api/payments/status/route.ts"]) {
      assert.match(read(f), /const paused = paymentsPausedResponse\(\);[^\n]*\n\s+if \(paused\) return paused;/, f);
    }
    assert.match(read("src/app/api/entitlement/route.ts"), /export \{ GET \} from "\.\.\/billing\/route"/);
    assert.match(read("src/middleware.ts"), /!paymentsEnabled\(\) && \(path === "\/billing" \|\| path\.startsWith\("\/billing\/"\)\)/);
    const hook = read("src/app/api/payments/webhook/route.ts");
    assert.doesNotMatch(hook, /paymentsPausedResponse/);
    assert.match(hook, /deliberately STAYS ON/);
  });

  await t.test("6. No payment UI while paused", () => {
    const header = read("src/components/layout/Header.tsx");
    assert.match(header, /const showBilling = paymentsEnabled\(\);/);
    assert.match(header, /user && showBilling && staff\.plan === "free"/);
    assert.match(read("src/app/page.tsx"), /\{showPricing && \(\s+<section id="pricing"/);
    assert.match(read("src/components/layout/Footer.tsx"), /paymentsEnabled\(\) \? \[\{ label: "Pricing"/);
    const ent = read("src/components/billing/useEntitlement.tsx");
    assert.match(ent, /if \(!enabled\) return null;/);
    assert.match(ent, /const upgradeModal = enabled \?/);
    const gen = read("src/components/engine/useEngineBilling.tsx");
    assert.match(gen, /if \(!payOn\) return null;/);
    assert.match(gen, /const ui = !payOn \? null :/);
    assert.match(read("src/app/(main)/script-generator/page.tsx"), /\{billingUi\.ui\}/);
    assert.match(read("src/components/feed/NicheFeed.tsx"), /if \(!paymentsEnabled\(\)\) return null;/);
    assert.match(read("src/app/(main)/profile/page.tsx"), /paymentsEnabled\(\) && recommendations\?\.lockedTopics > 0/);
    assert.match(read("src/app/terms/page.tsx"), /PAY_ON \? \{\s+id: "plans"/);
    assert.match(read("src/app/privacy/page.tsx"), /\{PAY_ON && \(\s+<li>\s+<strong>Fapshi:/);
  });

  await t.test("7. Nothing deleted: payment code, migrations and README are in place", () => {
    for (const f of [
      "src/lib/payments/logic.ts", "src/lib/payments/server.ts", "src/lib/payments/fapshi.ts",
      "src/app/api/payments/webhook/route.ts", "src/app/(main)/billing/page.tsx",
      "supabase/migrations/20261128000001_payments_subscriptions.sql", "PAYMENTS_README.md",
    ]) assert.ok(fs.existsSync(f), f);
  });
});
