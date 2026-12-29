/**
 * Manual screenshots (redesign Phase 5): the main screens at five device sizes, for the user / admin manuals and the
 * Help Center. Uses the test account (TEST_USER_EMAIL / TEST_USER_PASSWORD in .env.local, never printed) and the demo
 * data in the database. Personal data is never captured: before each picture the account's own name, username and
 * email are replaced on screen by "Demo Creator" (nothing is changed in the database).
 *
 *   npm run build && npx next start -p 3100     (in another terminal)
 *   npm run screenshots                         -> docs/screenshots/<size>/<screen>.jpg
 *   BASE_URL=https://... npm run screenshots    (another address)
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const OUT = "docs/screenshots";
const SHARED = process.env.SHARED_VIDEO || "/niches/branding-marketing/v/7625998191787248918";
const SIZES = [
  { name: "phone-390", width: 390, height: 844, mobile: true },
  { name: "zfold-cover-344", width: 344, height: 882, mobile: true },
  { name: "zfold-open-880", width: 880, height: 1000, mobile: true },
  { name: "tablet-820", width: 820, height: 1180, mobile: true },
  { name: "desktop-1440", width: 1440, height: 900, mobile: false },
];
const env = fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8") : "";
const get = (k) => (env.match(new RegExp("^\\s*" + k + "\\s*=\\s*(.+)$", "m"))?.[1] || "").trim().replace(/^["']|["']$/g, "");

const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));

async function signIn() {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(BASE + "/signin", { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForTimeout(4000);
  await p.locator('input[type="email"]').fill(get("TEST_USER_EMAIL"));
  await p.locator('input[type="password"]').fill(get("TEST_USER_PASSWORD"));
  await p.locator('button[type="submit"]').first().click();
  await p.waitForURL((u) => !u.pathname.startsWith("/signin"), { timeout: 90000 });
  // The account's own name is needed to hide it: retry on slow connections, and stop if it cannot be read
  let me = {};
  for (let i = 0; i < 8 && !me.displayName; i++) {
    me = await p.evaluate(() => fetch("/api/me", { cache: "no-store" }).then((r) => r.json()).catch(() => ({})));
    if (!me.displayName) await p.waitForTimeout(2500);
  }
  if (!me.displayName) throw new Error("Could not read the test account's name, so it cannot be hidden. No screenshots taken.");
  const state = await ctx.storageState();
  await ctx.close();
  return { state, me };
}

/** Replaces the account's own name, username, email and initials on screen (text and form fields). */
async function anonymize(page, me) {
  // Names come from two places: the profile (me.displayName) and the sign-in account metadata the header uses
  const meta = await page.evaluate(() => {
    const pick = (m) => [m.display_name, m.full_name, m.name, m.first_name, m.last_name, m.first_name && m.last_name ? m.first_name + " " + m.last_name : null];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (!/^sb-.*-auth-token/.test(k)) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k) || "{}");
        return pick((v.user || {}).user_metadata || {});
      } catch {}
    }
    // The session cookie may be split into parts (sb-...-auth-token.0, .1, ...): join them in order
    const parts = document.cookie
      .split("; ")
      .filter((c) => /^sb-.*-auth-token(\.\d+)?=/.test(c))
      .sort((x, y) => Number((x.match(/\.(\d+)=/) || [0, 0])[1]) - Number((y.match(/\.(\d+)=/) || [0, 0])[1]));
    if (parts.length) {
      try {
        const raw = decodeURIComponent(parts.map((c) => c.split("=").slice(1).join("=")).join(""));
        const text = raw.startsWith("base64-") ? atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/")) : raw;
        return pick((JSON.parse(text).user || {}).user_metadata || {});
      } catch {}
    }
    return [];
  });
  // Longest first, so "First Last" is replaced before "First"
  const words = [...new Set([me.displayName, me.username, get("TEST_USER_EMAIL"), ...meta].filter((w) => typeof w === "string" && w.trim().length > 1))].sort(
    (x, y) => y.length - x.length
  );
  const initials = (meta[0] || me.displayName || "").split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase();
  await page.evaluate(
    ({ words, initials }) => {
      const swap = (s) => words.reduce((acc, w) => acc.split(w).join(w.includes("@") ? "demo@example.com" : "Demo Creator"), s);
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const v = n.nodeValue || "";
        if (words.some((w) => v.includes(w))) n.nodeValue = swap(v);
        else if (initials && v.trim() === initials) n.nodeValue = v.replace(initials, "DC");
      }
      document.querySelectorAll("input, textarea").forEach((el) => {
        if (words.some((w) => el.value.includes(w))) el.value = swap(el.value);
      });
    },
    { words, initials }
  );
  return words;
}

const { state, me } = await signIn();
const shot = async (page, size, name) => {
  // Wait until loading screens are gone (slow connections), at most 60 s
  await page
    .waitForFunction(() => !/Loading Your CreatorLab Profile|Loading videos|Chargement/.test(document.body.innerText), null, { timeout: 60000 })
    .catch(() => {});
  await page.waitForTimeout(800);
  const words = await anonymize(page, me);
  // Never save a picture that still shows the account's name or email: stop instead
  const leaked = await page.evaluate((list) => list.some((w) => document.body.innerText.includes(w)), words.filter((w) => w.length > 2));
  if (leaked) throw new Error(`personal data still on screen in ${size.name}/${name}; picture not saved`);
  const dir = path.join(OUT, size.name);
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.jpg`), type: "jpeg", quality: 72 });
  console.log(`saved ${size.name}/${name}.jpg`);
};

// ONLY=tablet-820,zfold-open-880 captures just those sizes
const ONLY = (process.env.ONLY || "").split(",").filter(Boolean);
for (const size of SIZES.filter((s) => !ONLY.length || ONLY.includes(s.name))) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("creatorlab:tourSeen", "1");
      localStorage.setItem("creatorlab:view-mode", "feed");
    } catch {}
  });
  const page = await ctx.newPage();
  const go = async (url) => {
    await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(3500);
  };
  try {
    await go("/niches?change=1");
    await shot(page, size, "01-niche-picker");

    await go("/niches/branding-marketing");
    await page.locator("article").first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(1500);
    await shot(page, size, "02-feed");

    await page.locator("article").first().getByRole("button", { name: /^Discussion:/ }).click();
    await page.waitForTimeout(2500);
    await shot(page, size, "03-comments");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);

    await page.locator("article").first().getByRole("button", { name: /^Play:/ }).click();
    await page.waitForTimeout(3500);
    await shot(page, size, "04-video-window");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1200);

    await page.getByRole("radio", { name: /Watch/ }).click();
    await page.waitForTimeout(3500);
    await shot(page, size, "05-watch-mode");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);

    await go("/script-generator");
    await shot(page, size, "06-creator-engine");
    await go("/profile");
    await shot(page, size, "07-profile");
    await go("/help");
    await shot(page, size, "08-help");
  } catch (err) {
    console.error(`${size.name}: ${err.message.split("\n")[0]}`);
  }
  await ctx.close();

  // Signed out: a shared video link
  const pub = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile });
  const pp = await pub.newPage();
  await pp.goto(BASE + SHARED, { waitUntil: "domcontentloaded", timeout: 120000 });
  await pp.waitForTimeout(4000);
  const dir = path.join(OUT, size.name);
  fs.mkdirSync(dir, { recursive: true });
  await pp.screenshot({ path: path.join(dir, "09-shared-video-signed-out.jpg"), type: "jpeg", quality: 72 });
  console.log(`saved ${size.name}/09-shared-video-signed-out.jpg`);
  await pub.close();
}
await browser.close();
