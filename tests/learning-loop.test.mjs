import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Phase 4: saved scripts, consent and privacy, feedback signals, retrieval, review queue, export, admin view. */
const read = (f) => fs.readFileSync(f, "utf8");
const sql = read("supabase/migrations/20261205000001_learning_loop.sql");

test("Learning from usage (Phase 4)", async (t) => {
  await t.test("1. Scripts and chats are stored per user with niche, chat, date, input and length; users view and delete their own", () => {
    assert.match(read("supabase/migrations/20261203000001_creator_engine_chats.sql"), /add column if not exists chat_id[\s\S]*add column if not exists input[\s\S]*add column if not exists duration_seconds/);
    assert.match(read("src/app/api/scripts/history/route.ts"), /\.delete\(\)\.eq\("id", id\)\.eq\("user_id", gate\.account\.userId\)/);
    assert.match(read("src/app/api/chats/[id]/route.ts"), /export async function DELETE/);
  });

  await t.test("2. Consent: off by default, explained, withdrawable; withdrawal and deletion remove the user's examples", () => {
    assert.match(sql, /improvement_opt_in boolean not null default false/);
    assert.match(sql, /new\.improvement_opt_in = false and coalesce\(old\.improvement_opt_in, false\) = true/);
    assert.match(sql, /new\.deletion_requested_at is not null and old\.deletion_requested_at is null/);
    assert.match(sql, /delete from public\.curated_examples where source_user_id = new\.id;/);
    assert.match(sql, /source_script_id uuid unique references public\.generated_scripts\(id\) on delete cascade/, "deleting a script removes its example");
    const card = read("src/components/profile/ConsentCard.tsx");
    assert.match(card, /off unless you turn it on/);
    assert.match(read("src/app/privacy/page.tsx"), /id: "improvement"/);
  });

  await t.test("3. Anonymizing: emails, phone numbers and the user's own names are replaced before anything enters the queue", () => {
    assert.match(sql, /'\[EMAIL\]'/);
    assert.match(sql, /'\[PHONE\]'/);
    assert.match(sql, /'\[NAME\]'/);
    assert.match(sql, /anonymize_text\(s\.script, array\[p\.first_name, p\.last_name, p\.display_name, p\.username\]\)/);
    assert.match(sql, /anonymize_text\(s\.input,/, "the request is anonymized too");
  });

  await t.test("4. Only consented, good-signal scripts are collected; thumbs down never", () => {
    assert.match(sql, /where p\.improvement_opt_in = true/);
    assert.match(sql, /p\.deletion_requested_at is null/);
    assert.match(sql, /\(f\.rating = 1 or \(f\.copied and coalesce\(f\.rating, 0\) <> -1\)\)/);
    assert.match(sql, /if auth\.uid\(\) is not null and not public\.is_admin\(\) then/, "API callers must be admins");
    assert.match(sql, /cron\.schedule\('creatorlab-collect-examples', '0 3 \* \* 1'/, "weekly job");
  });

  await t.test("5. Who wrote an example is never readable through the API", () => {
    assert.match(sql, /revoke all on public\.curated_examples from anon, authenticated;/);
    const grant = sql.match(/grant select \(([^)]+)\)\s*on public\.curated_examples to authenticated;/);
    assert.ok(grant, "column-level grant");
    assert.doesNotMatch(grant[1], /source_user_id|source_script_id/);
    assert.match(sql, /using \(status = 'approved' or public\.is_admin\(\)\)/, "non-admins only see approved examples");
  });

  await t.test("6. Signals: thumbs up / down and copied, only on the user's own scripts", () => {
    assert.match(sql, /s\.id = script_id and s\.user_id = auth\.uid\(\)/);
    const ui = read("src/components/engine/ScriptMessage.tsx");
    assert.match(ui, /aria-label=(\{t\()?"Good script"/);
    assert.match(ui, /aria-label=(\{t\()?"Not good"/);
    assert.match(ui, /sendFeedback\(\{ copied: true \}\)/);
    assert.match(read("src/app/api/scripts/feedback/route.ts"), /requireRole\("user"\)/);
  });

  await t.test("7. Retrieval: approved examples + the user's own recent topics go into script requests", () => {
    const route = read("src/app/api/chats/[id]/messages/route.ts");
    assert.match(route, /approvedExamples\(db, chat\.niche_id, duration\)/);
    assert.match(route, /recentOwnTopics\(db, account\.userId, chat\.niche_id\)/);
    const ex = read("src/lib/chat/examples.ts");
    assert.match(ex, /\.eq\("status", "approved"\)/, "only approved examples");
    assert.match(ex, /Never copy their sentences/);
  });

  await t.test("8. Admin: overview, review (approve / edit / reject / delete), collect now, JSONL export, all audited", () => {
    const api = read("src/app/api/admin/learning/route.ts");
    assert.match(api, /requireRole\("admin"\)/);
    for (const a of ["collect", "review", "delete"]) assert.ok(api.includes(`body?.action === "${a}"`), a);
    const exp = read("src/app/api/admin/learning/export/route.ts");
    assert.match(exp, /application\/x-ndjson/);
    assert.match(exp, /\.jsonl/);
    assert.doesNotMatch(exp, /source_user_id/);
    assert.match(sql, /insert into public\.audit_log[\s\S]*'example_reviewed'/);
    assert.match(read("src/app/(hidden)/admin/page.tsx"), /\["learning", "Learning"\]/);
  });

  await t.test("9. The migration is additive", () => {
    assert.doesNotMatch(sql, /drop table|drop column|truncate/i);
  });
});
