/**
 * Speed check (redesign Phase 4): a mid-range phone on Fast 4G. CPU 4x slower than this computer, 9 Mbit/s down,
 * 1.5 Mbit/s up, 150 ms latency, 390 x 844 screen. Measures, per page, after a cold load:
 *   LCP (largest paint, target < 2.5 s), CLS (layout shift, target < 0.1), tap response (INP-like, target < 200 ms).
 *
 *   npm run check:speed          (needs the production server on BASE_URL, default http://localhost:3100)
 *
 * Signs in with TEST_USER_EMAIL / TEST_USER_PASSWORD from .env.local (never printed). Exits 1 if a target is missed.
 * Note: numbers from a local server over an emulated network; the live site adds real network and server time.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const env = fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8") : "";
const get = (k) => (env.match(new RegExp("^\\s*" + k + "\\s*=\\s*(.+)$", "m"))?.[1] || "").trim().replace(/^["']|["']$/g, "");
const SHARED = process.env.SHARED_VIDEO || "/niches/branding-marketing/v/7625998191787248918";

const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));

async function signedInState() {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(BASE + "/signin", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(4000);
  await p.locator('input[type="email"]').fill(get("TEST_USER_EMAIL"));
  await p.locator('input[type="password"]').fill(get("TEST_USER_PASSWORD"));
  await p.locator('button[type="submit"]').first().click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin"), { timeout: 45000 });
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

async function measure(label, url, state, tapSelector) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("creatorlab:tourSeen", "1");
      localStorage.setItem("creatorlab:view-mode", "feed");
    } catch {}
    window.__lcp = 0;
    window.__cls = 0;
    window.__inp = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__cls += e.value))).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__inp = Math.max(window.__inp, e.duration)))).observe({ type: "event", buffered: true, durationThreshold: 16 });
  });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.goto(BASE + url, { waitUntil: "load", timeout: 120000 });
  await p.waitForTimeout(6000);
  if (tapSelector) {
    const el = p.locator(tapSelector).first();
    if (await el.count()) {
      await el.tap().catch(() => {});
      await p.waitForTimeout(1500);
    }
  }
  const r = await p.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls, inp: window.__inp }));
  await ctx.close();
  const ok = { lcp: r.lcp < 2500, cls: r.cls < 0.1, inp: !tapSelector || r.inp < 200 };
  console.log(
    `${Object.values(ok).every(Boolean) ? "ok  " : "MISS"} ${label.padEnd(22)} LCP ${(r.lcp / 1000).toFixed(2)} s${ok.lcp ? "" : " (!)"}  ` +
      `CLS ${r.cls.toFixed(3)}${ok.cls ? "" : " (!)"}${tapSelector ? `  tap ${Math.round(r.inp)} ms${ok.inp ? "" : " (!)"}` : ""}`
  );
  return Object.values(ok).every(Boolean);
}

const state = await signedInState();
const results = [
  await measure("feed (signed in)", "/niches/branding-marketing", state, '[role="toolbar"] button:nth-child(2)'),
  await measure("shared video (public)", SHARED, { cookies: [], origins: [] }, null),
  await measure("landing (public)", "/", { cookies: [], origins: [] }, null),
];
await browser.close();
if (results.includes(false)) {
  console.error("\nSome targets were missed (marked (!)).");
  process.exit(1);
}
console.log("\nAll targets met.");
