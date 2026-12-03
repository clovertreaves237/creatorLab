import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Phase 6 (what's new announcements, web push) and the personal accent colour palette. */
const read = (f) => fs.readFileSync(f, "utf8");
const sql = read("supabase/migrations/20261207000001_announcements_push.sql");
const A = await import("../src/lib/theme/accent.ts");

test("Update announcements (Phase 6)", async (t) => {
  await t.test("1. Only an admin publishes; every targeted user gets it under the bell; audited", () => {
    assert.match(sql, /if not public\.is_admin\(\) then raise exception 'Only admins can publish announcements\.'/);
    assert.match(sql, /insert into public\.notifications \(user_id, type, title, body, link, data\)[\s\S]*'announcement'/);
    assert.match(sql, /'announcement_published'/);
    const api = read("src/app/api/admin/announcements/route.ts");
    assert.match(api, /requireRole\("admin"\)/);
    assert.match(api, /title\.length < 3 \|\| title\.length > 100/);
    assert.match(api, /text\.length < 3 \|\| text\.length > 300/);
  });

  await t.test("2. Never automatic: nothing publishes on a GitHub push or a deploy", () => {
    const vercel = read("vercel.json");
    assert.doesNotMatch(vercel, /crons|announce/i);
    const workflows = fs.existsSync(".github/workflows") ? fs.readdirSync(".github/workflows").map((f) => read(`.github/workflows/${f}`)).join("\n") : "";
    assert.doesNotMatch(workflows, /announcements/);
    assert.ok(!fs.existsSync("src/app/api/webhooks/github"), "no GitHub webhook");
  });

  await t.test("3. Read / unread per user: tracked on each user's notification; What's new marks read", () => {
    assert.match(sql, /n\.data->>'announcement_id' = a\.id::text and n\.read_at is not null/);
    assert.match(read("src/app/api/announcements/route.ts"), /update\(\{ read_at: new Date\(\)\.toISOString\(\) \}\)/);
    assert.match(read("src/components/notifications/WhatsNew.tsx"), /aria-label=\{t\("New"\)\}/);
  });

  await t.test("4. Web push is opt-in per device, admin-only targets, dead devices removed, keys server-side", () => {
    assert.match(sql, /create policy "Users add own push" on public\.push_subscriptions for insert with check \(auth\.uid\(\) = user_id\)/);
    assert.match(sql, /if not public\.is_admin\(\) then raise exception 'Only admins can send pushes\.'/);
    assert.match(sql, /delete from public\.push_subscriptions where endpoint = any/);
    assert.match(read("src/lib/push/server.ts"), /e\?\.statusCode === 404 \|\| e\?\.statusCode === 410/);
    assert.match(read("src/components/notifications/PushToggle.tsx"), /Add to Home Screen/, "iPhone needs the installed app");
    assert.match(read("public/sw.js"), /addEventListener\("push"/);
    assert.match(read(".env.example"), /VAPID_PRIVATE_KEY=\s*$/m, "example file never holds a real key");
    assert.doesNotMatch(read("src/components/notifications/PushToggle.tsx"), /VAPID_PRIVATE_KEY/);
  });

  await t.test("5. The migration is additive", () => {
    assert.doesNotMatch(sql, /drop table|drop column|truncate/i);
  });
});

test("Accent colour palette", async (t) => {
  await t.test("1. Every palette colour is readable on white (WCAG AA 4.5:1) and none is purple/violet", () => {
    for (const a of A.ACCENTS) {
      assert.ok(A.contrastOnWhite(a.id) >= 4.5, `${a.name} ${A.contrastOnWhite(a.id).toFixed(2)}`);
      assert.doesNotMatch(a.name, /purple|violet|indigo|lavender/i);
    }
  });

  await t.test("2. A custom colour that is too light is darkened until it is readable", () => {
    const r = A.readableAccent("#facc15"); // bright yellow
    assert.equal(r.adjusted, true);
    assert.ok(A.contrastOnWhite(r.hex) >= 4.5);
    assert.deepEqual(A.readableAccent("#111111"), { hex: "#111111", adjusted: false });
  });

  await t.test("3. Applied before first paint, saved on the device and the account, removable", () => {
    assert.match(read("src/lib/theme/themes.ts"), /\$\{ACCENT_BOOT_SNIPPET\}/);
    const ui = read("src/components/layout/ThemeSettings.tsx");
    assert.match(ui, /aria-label=\{t\("Choose an accent colour"\)\}/);
    assert.match(ui, /type="color"/);
    assert.match(ui, /chooseAccent\(null\)/, "back to the theme's own colour");
    assert.match(read("src/app/api/preferences/route.ts"), /!isHexColor\(body\.accent\)/);
    assert.match(sql, /ui_accent ~ '\^#\[0-9a-f\]\{6\}\$'/);
  });
});
