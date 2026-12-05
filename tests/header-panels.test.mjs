import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/**
 * Header panels (bell, site theme and colours, phone menu, account menu) close in every expected way.
 * Source checks; the full browser check is `npm run check:panels` (scripts/check-header-panels.mjs).
 */
const read = (f) => fs.readFileSync(f, "utf8");
const sheet = read("src/components/layout/HeaderSheet.tsx");
const bell = read("src/components/notifications/NotificationBell.tsx");
const theme = read("src/components/layout/ThemeSettings.tsx");
const header = read("src/components/layout/Header.tsx");
const css = read("src/app/globals.css");
const { FR } = await import("../src/lib/i18n/fr.ts");

test("Header panels close in every expected way", async (t) => {
  await t.test("1. Every header panel uses the shared HeaderSheet with a labelled X", () => {
    assert.match(bell, /<HeaderSheet[\s\S]*closeLabel=\{t\("Close notifications"\)\}/);
    assert.match(theme, /<HeaderSheet[\s\S]*closeLabel=\{t\("Close colour palette"\)\}/);
    assert.match(header, /closeLabel=\{t\("Close menu"\)\}/);
    assert.match(header, /closeLabel=\{t\("Close account menu"\)\}/);
    // 44x44 close button with its label
    assert.match(sheet, /aria-label=\{closeLabel\}[\s\S]*className="flex h-11 w-11/);
    for (const k of ["Close notifications", "Close colour palette", "Close menu", "Close account menu", "Account menu", "Menu"]) assert.ok(FR[k], `French for "${k}"`);
  });

  await t.test("2-5. Outside tap, Escape, swipe up on phones, page change", () => {
    assert.match(sheet, /addEventListener\("pointerdown", onDown\)/, "outside click/tap on tablets and desktops (pointer events work on iPhones)");
    assert.match(sheet, /pointer-events-auto bg-ink\/15/, "phone backdrop below the header");
    assert.match(sheet, /e\.key === "Escape"/);
    assert.match(sheet, /up > 60 \|\| fast/, "swipe up closes");
    assert.match(sheet, /usePathname\(\)[\s\S]*if \(openPanelId === id\) setOpenPanel\(null\);[\s\S]*\[pathname, id\]/, "page change closes");
    // The old mousedown-only outside handlers are gone (they did not fire for taps on iPhones)
    assert.doesNotMatch(bell, /mousedown/);
    assert.doesNotMatch(theme, /mousedown/);
    assert.doesNotMatch(header, /mousedown/);
  });

  await t.test("6. One header panel at a time", () => {
    assert.match(sheet, /let openPanelId: string \| null = null;/);
    for (const src of [bell, theme, header]) assert.match(src, /useHeaderPanel\(\)/);
    for (const src of [bell, theme, header]) assert.match(src, /data-header-panel-trigger/);
  });

  await t.test("7. Focus and ARIA: focus inside while open, back to the icon on close", () => {
    assert.match(sheet, /role="dialog"/);
    assert.match(sheet, /aria-modal=\{phone \? "true" : undefined\}/);
    assert.match(sheet, /aria-labelledby=\{titleId\}/);
    assert.match(sheet, /e\.key !== "Tab"/);
    assert.match(sheet, /anchor\.focus\(\{ preventScroll: true \}\)/);
    for (const src of [bell, theme]) assert.match(src, /aria-expanded=\{open\}[\s\S]*aria-controls=/);
  });

  await t.test("8-10. Scroll lock restored, reduced motion, safe areas", () => {
    assert.match(sheet, /const prev = \{ html: html\.style\.overflow, body: body\.style\.overflow \};[\s\S]*html\.style\.overflow = prev\.html;/);
    // Owner, 2026-12-05: panels drop down from the top as a floating card, never full width, on every size
    assert.match(sheet, /top: Math\.round\(r\.bottom \+ 10\)/, "under its icon, below the header (and the notch)");
    assert.match(sheet, /w-\[min\(22rem,calc\(100vw-2rem\)\)\]/, "phones: never the full screen width");
    assert.match(sheet, /rounded-2xl border-2 border-ink bg-white/);
    assert.doesNotMatch(sheet, /bottom-0 flex|rounded-t-2xl/, "no bottom sheet");
    assert.match(sheet, /calc\(100dvh - \$\{pos\.top \+ 16\}px\)/, "ends above the visible bottom (Safari's floating bar)");
    assert.match(sheet, /maxHeight: phone \? [\s\S]*min\(36rem, calc\(100dvh/, "desktop: capped height");
    assert.match(read("src/components/notifications/NotificationBell.tsx"), /footer=\{[\s\S]*See all notifications/, "See all notifications never scrolls away");
    assert.match(css, /\.sk-pop-in \{ animation: sk-pop-show/);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation-duration: 0\.01ms !important/);
  });

  await t.test("Bell badge and read/unread behaviour unchanged", () => {
    assert.match(bell, /setUnread\(json\.unread \|\| 0\)/);
    assert.match(bell, /\{unread > 9 \? "9\+" : unread\}/);
    assert.match(bell, /body: JSON\.stringify\(\{ all: true \}\)/);
    assert.match(bell, /setInterval\(load, 60000\)/);
  });
});
