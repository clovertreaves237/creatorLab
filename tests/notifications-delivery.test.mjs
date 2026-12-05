import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Notifications at every end (2026-12-05): push keys read at runtime, bell stays in step, push taps always open. */
const read = (f) => fs.readFileSync(f, "utf8");

test("Notifications work at every end", async (t) => {
  await t.test("1. Push keys are read when the server runs (a key added on the host is not frozen empty at build)", () => {
    const server = read("src/lib/push/server.ts");
    assert.doesNotMatch(server, /process\.env\.NEXT_PUBLIC_VAPID_PUBLIC_KEY/, "no build-time inlined key on the server");
    assert.match(server, /const PUBLIC_KEY_NAMES = \["NEXT_PUBLIC_" \+ "VAPID_PUBLIC_KEY"/);
    assert.match(server, /export function pushSetup\(\)/);
    const toggle = read("src/components/notifications/PushToggle.tsx");
    assert.doesNotMatch(toggle, /process\.env\.NEXT_PUBLIC_VAPID_PUBLIC_KEY/, "the browser gets the key from /api/push");
    assert.match(toggle, /fetch\("\/api\/push", \{ cache: "no-store" \}\)/);
    assert.match(read("src/app/api/push/route.ts"), /publicKey: pushConfigured\(\) \? vapidPublicKey\(\) : ""/);
    assert.match(read("src/app/api/admin/health/route.ts"), /push: \{ configured: push\.configured, missing: push\.missing \}/);
  });

  await t.test("2. The bell badge updates at once when notifications are read anywhere", () => {
    const list = read("src/components/notifications/NotificationList.tsx");
    assert.match(list, /export function notifyNotificationsChanged\(\)/);
    assert.match(list, /body: JSON\.stringify\(\{ ids \}\),\s*\}\)\.catch\(\(\) => \{\}\);\s*notifyNotificationsChanged\(\);/);
    const bell = read("src/components/notifications/NotificationBell.tsx");
    assert.match(bell, /window\.addEventListener\(NOTIFICATIONS_CHANGED, onFocus\)/);
    assert.match(bell, /document\.addEventListener\("visibilitychange", onVisible\)/);
    assert.match(read("src/app/(main)/profile/page.tsx"), /loadNotifications\(\);\s*notifyNotificationsChanged\(\);/);
    assert.match(read("src/components/notifications/WhatsNew.tsx"), /\.then\(\(\) => notifyNotificationsChanged\(\)\)/);
  });

  await t.test("3. Tapping a phone notification always opens the page", () => {
    const sw = read("public/sw.js");
    assert.match(sw, /await w\.navigate\(url\)/);
    assert.match(sw, /return self\.clients\.openWindow\(url\);/);
    assert.match(sw, /data\.url\.startsWith\("\/"\) \|\| data\.url\.startsWith\("https:\/\/"\)/, "only CreatorLab pages or https links");
  });
});
