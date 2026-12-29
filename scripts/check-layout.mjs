/**
 * Layout check (redesign Phase 4): nothing may scroll sideways or stick out of the screen, at every supported width,
 * with stress content (long titles and names, 1.9M counts, many tags, long links), and while a foldable phone is
 * folded / unfolded (344px -> 880px without a reload).
 *
 *   npm run check:layout                 (needs `npm run build && npm start -- -p 3100` running)
 *   BASE_URL=https://... npm run check:layout
 *
 * Signs in with TEST_USER_EMAIL / TEST_USER_PASSWORD from .env.local (never printed). Exits 1 on any problem.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const WIDTHS = [320, 344, 360, 390, 820, 880, 1440, 1920];
const env = fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8") : "";
const get = (k) => (env.match(new RegExp("^\\s*" + k + "\\s*=\\s*(.+)$", "m"))?.[1] || "").trim().replace(/^["']|["']$/g, "");
const LONG = "Supercalifragilisticexpialidocious".repeat(3);

/** One stress creator card, shaped like /api/outliers. */
function stressCard(platform, rank) {
  const id = platform === "youtube" ? `stress${rank}abcd` : `7${String(rank).padStart(18, "0")}`;
  return {
    id: `stress-${platform}-${rank}`, niche_id: "branding-marketing", platform, locked: false, rank,
    display_name: `A Very Long Creator Name That Keeps Going ${LONG}`, handle: `@${LONG.toLowerCase()}`,
    profile_url: `https://example.com/${LONG}/${LONG}`, channel_id: "x", followers: 1_900_000, followers_formatted: "1.9M",
    followers_checked_on: "2026-12-29", curated_by: `Curator ${LONG}`, curated_on: "2026-12-29", score: 100,
    criteria_checked: ["Consistent Posting (>=2 videos/week)", "Strong 3-Second Spoken Hook", "African / Cameroonian Market Resonance", LONG, "Another tag", "And one more"],
    videos: [0, 1, 2, 3].map((n) => ({
      id: `${id}${n}`, title: `${"An extremely long video title with many words and no early stop ".repeat(4)} ${LONG}`,
      short_description: LONG, publish_date: "2026-12-01", duration_seconds: 3725, duration_formatted: "62:05",
      thumbnail_url: "", video_url: `https://www.tiktok.com/@${LONG}/video/${id}`, embed_url: `https://www.youtube-nocookie.com/embed/${id}`,
      is_best_performing: true, days_ago: 3, curator_note: `Why: ${LONG} ${LONG}`.slice(0, 160), track: "hook",
      stats: { views: 1_900_000, likes: 21_300, comments: 999_999, as_of: "2026-12-29" },
    })),
  };
}

async function signIn(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(BASE + "/signin", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(4000);
  await p.locator('input[type="email"]').fill(get("TEST_USER_EMAIL"));
  await p.locator('input[type="password"]').fill(get("TEST_USER_PASSWORD"));
  await p.locator('button[type="submit"]').first().click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin"), { timeout: 45000 });
  const file = path.join(os.tmpdir(), "creatorlab-layout-state.json");
  await ctx.storageState({ path: file });
  await ctx.close();
  return file;
}

/** Overflow at this width: page scroll width and elements whose right edge is past the screen (outside scrollers). */
const measure = (p) =>
  p.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const inScroller = (el) => {
      for (let n = el.parentElement; n; n = n.parentElement) {
        const o = getComputedStyle(n).overflowX;
        if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true;
      }
      return false;
    };
    const past = [...document.querySelectorAll("main *")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.right > w + 1 && !inScroller(el);
    });
    return { scroll: document.documentElement.scrollWidth - w, past: past.length, sample: past.slice(0, 3).map((e) => e.tagName + "." + String(e.className).slice(0, 60)) };
  });

const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
const state = await signIn(browser);
const problems = [];
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: w, height: 900 } });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("creatorlab:view-mode", "feed");
      localStorage.setItem("creatorlab:tourSeen", "1");
    } catch {}
  });
  const p = await ctx.newPage();
  await p.route("**/api/outliers?**", (route) => {
    const platform = new URL(route.request().url()).searchParams.get("platform") || "youtube";
    route.fulfill({ json: { plan: "open", unlocked: true, items: [stressCard(platform, 1), stressCard(platform, 2)], total: 2, nextCursor: null } });
  });
  for (const url of ["/niches/branding-marketing", "/niches?change=1"]) {
    await p.goto(BASE + url, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(3500);
    const skip = p.getByText("Skip tour");
    if (await skip.count()) await skip.first().click().catch(() => {});
    const m = await measure(p);
    const ok = m.scroll <= 0 && m.past === 0;
    console.log(`${ok ? "ok  " : "FAIL"} ${String(w).padStart(4)}px ${url}  sideways=${Math.max(0, m.scroll)}px  past-edge=${m.past}${ok ? "" : "  " + m.sample.join(" | ")}`);
    if (!ok) problems.push(`${w}px ${url}`);
  }
  await ctx.close();
}

// Foldable: fold / unfold without a reload
{
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 344, height: 880 } });
  const p = await ctx.newPage();
  await p.route("**/api/outliers?**", (route) => route.fulfill({ json: { plan: "open", unlocked: true, items: [stressCard("youtube", 1)], total: 1, nextCursor: null } }));
  await p.goto(BASE + "/niches/branding-marketing", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(3500);
  for (const w of [880, 344, 880]) {
    await p.setViewportSize({ width: w, height: 880 });
    await p.waitForTimeout(700);
    const m = await measure(p);
    const ok = m.scroll <= 0 && m.past === 0;
    console.log(`${ok ? "ok  " : "FAIL"} fold -> ${w}px (no reload)  sideways=${Math.max(0, m.scroll)}px  past-edge=${m.past}`);
    if (!ok) problems.push(`fold ${w}px`);
  }
  await ctx.close();
}
await browser.close();
if (problems.length) {
  console.error(`\n${problems.length} layout problem(s): ${problems.join(", ")}`);
  process.exit(1);
}
console.log("\nAll widths clean.");
