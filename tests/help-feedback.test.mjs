import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Phase 5: Help Center, first-time tour, feedback structures, admin inbox. */
const read = (f) => fs.readFileSync(f, "utf8");
const H = await import("../src/lib/help/articles.ts");

test("Help Center and feedback (Phase 5)", async (t) => {
  await t.test("1. Help covers what CreatorLab is, how to start, niches, chats and limits, and FAQs", () => {
    const ids = H.HELP_ARTICLES.map((a) => a.id);
    for (const id of ["what-is", "getting-started", "switch-niche", "creators", "why-this-worked", "pen-icon", "creator-engine", "lengths", "chats", "limits", "privacy", "feedback"]) {
      assert.ok(ids.includes(id), id);
    }
    const start = H.HELP_ARTICLES.find((a) => a.id === "getting-started");
    assert.match(start.steps.join(" "), /niche[\s\S]*Why this worked[\s\S]*pen icon[\s\S]*script/i, "pick niche, watch, Why this worked, pen icon, write a script");
    assert.ok(H.HELP_FAQS.length >= 6);
  });

  await t.test("2. No payment, locked content or unlocking anywhere in the help", () => {
    // What users can read: the help data and the component text (code comments are not shown, so they are removed)
    const noComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const all = JSON.stringify([H.HELP_ARTICLES, H.HELP_FAQS]) + noComments(read("src/components/help/HelpCenter.tsx")) + noComments(read("src/components/help/FirstRunTour.tsx"));
    assert.doesNotMatch(all, /subscri|upgrade|unlock|locked|payment|pricing|\bprice\b|XAF|Pro plan|premium/i);
  });

  await t.test("3. Personalized: where to start follows the user's goals and niche", () => {
    const s = H.startSuggestions(["customers", "followers"], "Tech News");
    assert.equal(s.length, 2);
    assert.match(s[0].title, /customers/i);
    assert.match(s[1].body, /Tech News/);
    assert.ok(H.startSuggestions([], null).length >= 2, "sensible default with no goals");
  });

  await t.test("4. Reachable from the main menu and footer; open to everyone", () => {
    assert.match(read("src/components/layout/Header.tsx"), /\{ href: "\/help", label: t\("Help"\) \}/);
    assert.match(read("src/components/layout/Footer.tsx"), /\{ label: "Help Center", href: "\/help" \}/);
    assert.doesNotMatch(read("src/middleware.ts"), /path\.startsWith\("\/help"\)/, "not behind sign-in");
  });

  await t.test("5. First-time tour: shown once per account, skippable, replayable", () => {
    const tour = read("src/components/help/FirstRunTour.tsx");
    assert.match(tour, /Skip tour/);
    assert.match(tour, /fetch\("\/api\/tour", \{ method: "POST" \}\)/);
    assert.match(read("src/app/api/tour/route.ts"), /Boolean\(r\?\.onboarding_completed_at\) && !r\?\.tour_completed_at/);
    assert.match(read("src/components/help/HelpCenter.tsx"), /onClick=\{openTour\}/);
    assert.match(read("src/app/layout.tsx"), /<FirstRunTour \/>/);
  });

  await t.test("6. Feedback: kinds, optional 1-5 rating, page + device attached, rate limited, own rows only", () => {
    const api = read("src/app/api/feedback/route.ts");
    assert.match(api, /requireRole\("user"\)/);
    assert.match(api, /takeToken\(`feedback:/);
    const sql = read("supabase/migrations/20261206000001_help_feedback.sql");
    assert.match(sql, /check \(kind in \('bug', 'idea', 'question', 'praise', 'article', 'script'\)\)/);
    assert.match(sql, /with check \(auth\.uid\(\) = user_id and status = 'new' and admin_reply is null\)/, "users cannot fake a reply or status");
    assert.match(sql, /rating smallint check \(rating between 1 and 5\)/);
    const dlg = read("src/components/feedback/FeedbackDialog.tsx");
    assert.match(dlg, /aria-label=\{t\("Rating from 1 \(poor\) to 5 \(great\)"\)\}/);
    assert.match(dlg, /We attach this page/);
    assert.match(read("src/app/layout.tsx"), /<FeedbackDialog \/>/);
  });

  await t.test("7. Was this helpful? on help topics, and What went wrong? after a thumbs-down", () => {
    assert.match(read("src/components/help/HelpCenter.tsx"), /aria-label=(\{t\()?"Yes, helpful"/);
    const sm = read("src/components/engine/ScriptMessage.tsx");
    assert.match(sm, /What went wrong\?/);
    assert.match(sm, /kind: "script", script_id: meta\.script_id, reasons/);
  });

  await t.test("8. Admin inbox: statuses, replies reach the user's bell, audited", () => {
    const sql = read("supabase/migrations/20261206000001_help_feedback.sql");
    assert.match(sql, /if not public\.is_admin\(\) then raise exception 'Only admins can respond to feedback\.'/);
    assert.match(sql, /insert into public\.notifications \(user_id, type, title, body, link, data\)/);
    assert.match(sql, /'feedback_responded'/);
    assert.match(read("src/app/(hidden)/admin/page.tsx"), /\["feedback", "Feedback"\]/);
    assert.match(read("src/app/api/admin/feedback/route.ts"), /requireRole\("admin"\)/);
    assert.doesNotMatch(sql, /drop table|drop column|truncate/i);
  });
});
