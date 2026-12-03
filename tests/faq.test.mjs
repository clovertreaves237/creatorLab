import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Managed FAQ (migration 16): admins keep the landing page and Help Center answers true. */
const read = (f) => fs.readFileSync(f, "utf8");
const sql = read("supabase/migrations/20261209000001_faqs.sql");
const F = await import("../src/lib/faq/shared.ts");

test("Managed FAQ", async (t) => {
  await t.test("1. Database: everyone reads published answers, only admins change them, every change audited, additive", () => {
    assert.match(sql, /create policy "Anyone reads published faqs" on public\.faqs for select using \(published or public\.is_admin\(\)\)/);
    assert.match(sql, /create policy "Admins manage faqs" on public\.faqs for all using \(public\.is_admin\(\)\) with check \(public\.is_admin\(\)\)/);
    assert.match(sql, /grant select on public\.faqs to anon, authenticated;/);
    assert.match(sql, /create trigger faqs_audit after insert or update or delete on public\.faqs/);
    assert.match(sql, /placement in \('landing', 'help', 'both'\)/);
    assert.match(sql, /on conflict \(slug\) do nothing;/, "re-running never overwrites an admin's edit");
    assert.doesNotMatch(sql, /drop table|drop column|truncate/i);
  });

  await t.test("2. The built-in copy matches the database seed exactly (same slugs and questions)", () => {
    const seedSlugs = [...sql.matchAll(/^\('([a-z0-9-]+)', '((?:[^']|'')+)',/gm)].map((m) => [m[1], m[2].replace(/''/g, "'")]);
    assert.equal(seedSlugs.length, F.DEFAULT_FAQS.length);
    for (const [slug, question] of seedSlugs) {
      const d = F.DEFAULT_FAQS.find((f) => f.slug === slug);
      assert.ok(d, `built-in copy is missing ${slug}`);
      assert.equal(d.question, question, `question differs for ${slug}`);
    }
  });

  await t.test("3. The answers say what is true today (no outdated claims)", () => {
    const all = JSON.stringify(F.DEFAULT_FAQS) + sql;
    assert.doesNotMatch(all, /120[- ]?s(econd)?/i, "scripts are no longer capped at 120 seconds");
    assert.doesNotMatch(all, /never store|discarded/i, "chats are stored (privately, deletable)");
    assert.doesNotMatch(all, /not verified by watching/i, "YouTube videos are analysed from the video");
    assert.match(all, /15 seconds to 30 minutes/);
    assert.match(all, /20 scripts a day/);
    for (const f of F.DEFAULT_FAQS) assert.ok(f.question_fr && f.answer_fr, `${f.slug} has French`);
  });

  await t.test("4. Language, placement and review rules", () => {
    const faq = { question: "Q?", answer: "A.", question_fr: "Q fr ?", answer_fr: "R fr." };
    assert.deepEqual(F.localize(faq, "fr"), { question: "Q fr ?", answer: "R fr." });
    assert.deepEqual(F.localize({ ...faq, answer_fr: null }, "fr"), { question: "Q?", answer: "A." }, "half a translation shows English");
    assert.deepEqual(F.localize(faq, "en"), { question: "Q?", answer: "A." });
    assert.equal(F.showsOn({ placement: "both" }, "landing"), true);
    assert.equal(F.showsOn({ placement: "help" }, "landing"), false);
    const now = Date.parse("2026-12-03T00:00:00Z");
    assert.equal(F.needsReview({ reviewed_at: "2026-11-01T00:00:00Z" }, now), false);
    assert.equal(F.needsReview({ reviewed_at: "2026-08-01T00:00:00Z" }, now), true, `older than ${F.FAQ_REVIEW_DAYS} days`);
    assert.equal(F.slugify("Is CreatorLab free?"), "is-creatorlab-free");
  });

  await t.test("5. APIs: public read with a safe fallback; every change is admin only and validated", () => {
    const pub = read("src/app/api/faqs/route.ts");
    assert.doesNotMatch(pub, /requireRole/, "signed-out visitors can read the FAQ");
    assert.match(pub, /\.eq\("published", true\)/);
    assert.match(pub, /DEFAULT_FAQS\.filter/, "falls back to the built-in answers");
    const admin = read("src/app/api/admin/faqs/route.ts");
    assert.equal((admin.match(/requireRole\("admin"\)/g) || []).length, 4, "GET, POST, PATCH and DELETE");
    assert.match(admin, /French: fill in both the question and the answer, or leave both empty\./);
    assert.match(admin, /reviewed_at: now/, "editing counts as checking");
  });

  await t.test("6. Landing page and Help Center show the managed FAQ; admin tab exists", () => {
    const landing = read("src/app/page.tsx");
    assert.match(landing, /useFaqs\("landing"\)/);
    assert.doesNotMatch(landing, /const FAQ = \[/, "no hard-coded FAQ on the landing page");
    assert.match(landing, /Answers checked by the CreatorLab team on \{date\}\./);
    assert.match(read("src/components/help/HelpCenter.tsx"), /useFaqs\("help"\)/);
    assert.match(read("src/app/(hidden)/admin/page.tsx"), /\["faq", "FAQ"\]/);
    assert.match(read("src/components/admin/FaqPanel.tsx"), /Still true/);
  });
});
