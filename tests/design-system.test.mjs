import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Redesign Phase 0: design tokens and core components (2026-12-29). */
const read = (f) => fs.readFileSync(f, "utf8");
const themes = read("src/app/themes.css");
const tw = read("tailwind.config.ts");
const ds = Object.fromEntries(fs.readdirSync("src/components/ds").map((f) => [f, read(`src/components/ds/${f}`)]));
const all = Object.values(ds).join("\n");

test("Design system (Phase 0)", async (t) => {
  await t.test("1. Tokens: radii, shadows, motion and danger defined, and themed for Clay and Signal", () => {
    for (const v of ["--r-control", "--r-card", "--r-media", "--shadow-1", "--shadow-2", "--dur-1", "--dur-2", "--ease-out"]) assert.ok(themes.includes(v + ":"), v);
    assert.equal((themes.match(/--c-danger:/g) || []).length, 3, "danger in all three themes");
    const clay = themes.slice(themes.indexOf('[data-theme="clay"] {'), themes.indexOf("/* ---", themes.indexOf('[data-theme="clay"] {')));
    const signal = themes.slice(themes.indexOf('[data-theme="signal"] {'), themes.indexOf("/* Cards and inputs"));
    assert.match(clay, /--r-card: 22px/);
    assert.match(signal, /--r-card: 6px/);
    for (const k of ["caption", "small", "body", "title", "h3", "h2", "h1", "display"]) assert.ok(tw.includes(`${k}: [`), k);
    assert.match(tw, /e1: "var\(--shadow-1\)"/);
    assert.match(tw, /control: "var\(--r-control\)"/);
    assert.doesNotMatch(themes, /prefers-color-scheme: dark/, "no dark mode");
  });

  await t.test("2. Every core component from the brief exists and is exported", () => {
    const index = ds["index.ts"];
    for (const name of ["Button", "IconButton", "Card", "Badge", "Avatar", "Input", "Textarea", "Segmented", "Chips", "Modal", "Sheet", "Menu", "ToastProvider", "useToast", "Skeleton", "EmptyState"]) {
      assert.ok(index.split(/[^A-Za-z]+/).includes(name), name);
    }
    assert.match(read("src/app/layout.tsx"), /<ToastProvider>/);
  });

  await t.test("3. Windows and sheets close every way; sheet is a side panel on wide screens", () => {
    const o = ds["Overlay.tsx"];
    assert.match(o, /useDismiss\(open, onClose\)/, "Escape + Back");
    assert.match(o, /e\.target === e\.currentTarget && close\(\)/, "tap outside");
    assert.match(o, /label=\{t\("Close"\)\} onClick=\{close\}/, "X button");
    assert.match(o, /if \(drag > 90\) close\(\)/, "swipe down on phones");
    assert.match(o, /min-width: 768px/);
    assert.match(o, /before\?\.focus\?\.\(\)/, "focus returns");
  });

  await t.test("4. Accessible defaults: 44px controls, icon buttons need a label, reduced motion", () => {
    assert.match(ds["Button.tsx"], /md: "h-11/);
    assert.match(ds["Button.tsx"], /label: string;/);
    assert.match(read("src/app/globals.css"), /prefers-reduced-motion: reduce\) \{\n?\s*\.ds-rise/);
  });

  await t.test("5. Sketchbook rules hold in the new components", () => {
    assert.doesNotMatch(all, /gradient|backdrop-blur|Sparkles|animate-pulse|hover:scale|purple|indigo|violet/i);
    assert.doesNotMatch(all, /#[0-9a-fA-F]{3,6}\b/, "no raw hex");
    assert.doesNotMatch(all, /\b(red|amber|green|blue|gray|slate|zinc)-\d{2,3}\b/, "no stock palette colours");
  });

  await t.test("6. The gallery is a team reference: localhost only, 404 on the live site, previews and test links", () => {
    const page = read("src/app/design-system/page.tsx");
    assert.ok(page.includes('if (process.env.VERCEL_ENV === "production" || !isLocalHost(host)) notFound();'));
    assert.ok(page.includes('h === "localhost" || h === "127.0.0.1"'));
    assert.doesNotMatch(page, /trycloudflare/);
  });
});
