import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Admin announcements (2026-12-05 report: Publish stayed grey, the phone-notification box could not be clicked). */
const panel = fs.readFileSync("src/components/admin/AnnouncementsPanel.tsx", "utf8");
const api = fs.readFileSync("src/app/api/admin/announcements/route.ts", "utf8");

test("Announcement panel explains itself", async (t) => {
  await t.test("1. Publish says what is missing instead of staying grey without a reason", () => {
    assert.match(panel, /export function publishProblems\(/);
    assert.match(panel, /The link cannot contain spaces\./, "the case from the report: '/why this works'");
    assert.match(panel, /const valid = problems\.length === 0;/);
    assert.match(panel, /\{problems\.map\(\(p\) => \(/);
  });

  await t.test("2. The link is picked from CreatorLab's pages (no hand-typed paths)", () => {
    for (const page of ['"/creators"', '"/script-generator"', '"/help"']) assert.ok(panel.includes(`value: ${page}`), page);
    assert.match(panel, /Another address\.\.\./);
  });

  await t.test("3. Phone notification: a clickable box when set up, otherwise the missing settings and the fix", () => {
    assert.match(api, /pushMissing: pushSetup\(\)\.missing/);
    assert.match(panel, /\{pushReady \? \(\s*<label className="flex min-h-\[44px\] cursor-pointer/);
    assert.match(panel, /Phone notifications cannot be sent yet/);
    assert.doesNotMatch(panel, /disabled=\{!pushReady\}/, "no dead checkbox");
  });
});
