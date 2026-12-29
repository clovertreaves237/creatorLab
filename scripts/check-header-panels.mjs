/**
 * Browser check for the header panels (bell, site theme and colours, phone menu, account menu).
 * Every close method at phone, tablet and desktop sizes, with touch and keyboard.
 *
 *   npm run build && npx next start -p 3100     (in another terminal)
 *   npm run check:panels                        (BASE_URL=http://localhost:3100 by default)
 *
 * Signed-in state is SIMULATED in the browser (demo user and demo notifications served by request interception):
 * nothing is read from or written to the real database, and no real account is used.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:3100";
const env = fs.existsSync(".env.local") ? fs.readFileSync(".env.local", "utf8") : "";
const supabaseUrl = (env.match(/^NEXT_PUBLIC_SUPABASE_URL=(.+)$/m)?.[1] || "").trim();
const ref = supabaseUrl ? new URL(supabaseUrl).hostname.split(".")[0] : "demo";

const b64url = (s) => Buffer.from(s).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const demoUser = {
  id: "00000000-0000-4000-8000-000000000001",
  aud: "authenticated",
  role: "authenticated",
  email: "demo.creator@example.com",
  email_confirmed_at: "2026-12-01T10:00:00Z",
  user_metadata: { display_name: "Demo Creator", first_name: "Demo", last_name: "Creator" },
  app_metadata: { provider: "email" },
  created_at: "2026-12-01T10:00:00Z",
};
const jwt = [b64url('{"alg":"HS256","typ":"JWT"}'), b64url(JSON.stringify({ sub: demoUser.id, exp: now + 3600, role: "authenticated" })), "demo"].join(".");
const session = { access_token: jwt, refresh_token: "demo", token_type: "bearer", expires_in: 3600, expires_at: now + 3600, user: demoUser };
const cookie = `sb-${ref}-auth-token=base64-${b64url(JSON.stringify(session))}; path=/`;

const demoNotifications = [
  { id: "n1", type: "announcement", title: "New: script length up to 30 minutes", body: "Pick any length in the Creator Engine.", link: "/whats-new", data: {}, read_at: null, created_at: "2026-12-03T08:00:00Z" },
  { id: "n2", type: "system", title: "Welcome to CreatorLab", body: "Pick a niche to see outlier videos.", link: "/niches", data: {}, read_at: null, created_at: "2026-12-02T08:00:00Z" },
  { id: "n3", type: "system", title: "Your profile is set up", body: null, link: "/profile", data: {}, read_at: "2026-12-02T09:00:00Z", created_at: "2026-12-02T07:00:00Z" },
];

async function signedInPage(browser, viewport, opts = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: opts.touch, isMobile: opts.touch && viewport.width < 600, reducedMotion: opts.reduced ? "reduce" : "no-preference" });
  await ctx.addInitScript((c) => {
    document.cookie = c;
  }, cookie);
  await ctx.route("**/auth/v1/user**", (r) => r.fulfill({ json: demoUser }));
  await ctx.route("**/auth/v1/token**", (r) => r.fulfill({ json: session }));
  await ctx.route("**/rest/v1/**", (r) => r.fulfill({ json: [] }));
  await ctx.route("**/api/me", (r) => r.fulfill({ json: { plan: "free", displayName: "Demo Creator", avatarUrl: null, isCurator: false, adminPath: null } }));
  await ctx.route("**/api/notifications**", (r) =>
    r.request().method() === "GET" ? r.fulfill({ json: { notifications: demoNotifications, unread: 2 } }) : r.fulfill({ json: { ok: true } })
  );
  await ctx.route("**/api/preferences", (r) => r.fulfill({ json: {} }));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/help", { waitUntil: "load" });
  await page.locator('[data-header-panel-trigger][aria-label^="Notifications"]:visible').first().waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  return { ctx, page, errors };
}

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
};

const visibleTrigger = (page, label) => page.locator(`[data-header-panel-trigger][aria-label^="${label}"]:visible`).first();
const panel = (page) => page.locator('[role="dialog"]');
const panelGone = async (page) => {
  await page.waitForFunction(() => !document.querySelector("[data-header-sheet]"), null, { timeout: 3000 }).catch(() => {});
  return (await page.locator("[data-header-sheet]").count()) === 0;
};

async function testPanel(page, size, label, closeLabel, phone) {
  const trigger = visibleTrigger(page, label);
  const open = async () => {
    await trigger.click();
    await panel(page).waitFor({ state: "visible", timeout: 3000 });
    await page.waitForTimeout(260);
  };
  const tag = `${size} · ${closeLabel.replace("Close ", "")}`;

  // 1. X button: visible, 44x44, labelled, inside the screen; focus back on the icon
  await open();
  check(`${tag}: icon has aria-expanded=true while open`, (await trigger.getAttribute("aria-expanded")) === "true");
  const x = page.getByRole("button", { name: closeLabel });
  const box = await x.boundingBox();
  const vp = page.viewportSize();
  // Optional: SHOTS_DIR=<folder> saves a picture of each open panel (demo data only) to review the look
  if (process.env.SHOTS_DIR) await page.screenshot({ path: `${process.env.SHOTS_DIR}/${size.replace(/\W+/g, "-")}-${closeLabel.replace(/\W+/g, "-")}.png` });
  const pb = await panel(page).boundingBox();
  check(`${tag}: drops down from the top, not full width, ends on screen`, pb && pb.y < 120 && pb.width < vp.width - 20 && pb.y + pb.height <= vp.height, pb ? `${Math.round(pb.width)}px wide, y ${Math.round(pb.y)} to ${Math.round(pb.y + pb.height)}` : "missing");
  check(`${tag}: X is at least 44x44 and fully on screen`, box && box.width >= 44 && box.height >= 44 && box.y >= 0 && box.y + box.height <= vp.height && box.x + box.width <= vp.width, box ? `${Math.round(box.width)}x${Math.round(box.height)} at y=${Math.round(box.y)}` : "missing");
  if (phone) {
    const lock = await page.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow].join("/"));
    check(`${tag}: page behind is locked while open`, lock === "hidden/hidden", lock);
  }
  // Focus stays inside (Tab and Shift+Tab many times)
  for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
  let inside = await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+Tab");
  inside = inside && (await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))));
  check(`${tag}: keyboard focus stays inside`, inside);
  await x.click();
  check(`${tag}: closes with the X button`, await panelGone(page));
  check(`${tag}: focus returns to the icon`, await trigger.evaluate((el) => el === document.activeElement));
  check(`${tag}: icon has aria-expanded=false after close`, (await trigger.getAttribute("aria-expanded")) === "false");
  if (phone) {
    const lock = await page.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow].join("/"));
    check(`${tag}: page scroll restored after close`, lock === "/", lock || "empty");
  }

  // 2. Tap or click outside
  await open();
  // Phones: the gap beside the floating card (it never covers the full width)
  if (phone) await page.mouse.click(6, Math.round(vp.height / 2));
  else await page.mouse.click(Math.round(vp.width / 3), vp.height - 60);
  check(`${tag}: closes on a tap/click outside`, await panelGone(page));

  // 3. Escape
  await open();
  await page.keyboard.press("Escape");
  check(`${tag}: closes with Escape`, await panelGone(page));
  check(`${tag}: focus returns to the icon after Escape`, await trigger.evaluate((el) => el === document.activeElement));

  // 4. Swipe up on the title bar (phones; the panel came down from the top)
  if (phone) {
    await open();
    const grip = await page.locator('[role="dialog"] h2').boundingBox();
    const sx = Math.round(grip.x + 20);
    const sy = Math.round(grip.y + grip.height / 2);
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(sx, sy - i * 15);
    await page.mouse.up();
    check(`${tag}: closes with a swipe up`, await panelGone(page));
    // A small drag snaps back instead of closing
    await open();
    const g2 = await page.locator('[role="dialog"] h2').boundingBox();
    await page.mouse.move(g2.x + 20, g2.y + 5);
    await page.mouse.down();
    await page.mouse.move(g2.x + 20, g2.y - 20);
    await page.mouse.up();
    await page.waitForTimeout(300);
    check(`${tag}: a short drag does not close it`, (await page.locator("[data-header-sheet]").count()) === 1);
    await page.keyboard.press("Escape");
    await panelGone(page);
  }

  // 5. Page change
  await open();
  await page.evaluate(() => window.history.pushState(null, "", "/help?panel-check=" + Date.now().toString(36)));
  await page.evaluate(() => window.history.pushState(null, "", "/whats-new"));
  check(`${tag}: closes when the page changes`, await panelGone(page));
  await page.goto(BASE + "/help", { waitUntil: "load" });
}

async function run() {
  // Playwright's own Chromium, or the installed Google Chrome when that download is missing
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
  const sizes = [
    { name: "phone 390x844", viewport: { width: 390, height: 844 }, touch: true, phone: true },
    { name: "phone 360x800", viewport: { width: 360, height: 800 }, touch: true, phone: true },
    { name: "tablet 820x1180", viewport: { width: 820, height: 1180 }, touch: true, phone: false },
    { name: "desktop 1440x900", viewport: { width: 1440, height: 900 }, touch: false, phone: false },
  ];
  for (const s of sizes) {
    const { ctx, page, errors } = await signedInPage(browser, s.viewport, { touch: s.touch });
    const bell = visibleTrigger(page, "Notifications");
    if (!(await bell.count())) {
      check(`${s.name}: signed-in header (bell) appears`, false, "simulated sign-in did not take");
      await ctx.close();
      continue;
    }
    const badge = (await bell.innerText()).trim();
    check(`${s.name}: bell badge shows the unread count`, badge === "2", badge || "none");
    await testPanel(page, s.name, "Notifications", "Close notifications", s.phone);
    await testPanel(page, s.name, "Settings: site theme", "Close colour palette", s.phone);
    // Phones and tablets use the compact app header with the menu button (full navigation from 1024px)
    if (s.viewport.width < 1024) await testPanel(page, s.name, "Toggle menu", "Close menu", s.phone);
    else await testPanel(page, s.name, "Account menu", "Close account menu", s.phone);

    // 6. One at a time: open the bell, then the palette without closing the bell
    await visibleTrigger(page, "Notifications").click();
    await page.getByRole("button", { name: "Close notifications" }).waitFor();
    if (s.phone) await page.waitForTimeout(260);
    // A real tap at the palette icon's position (on phones it lands on the sheet's backdrop, which passes it on)
    const pb = await visibleTrigger(page, "Settings: site theme").boundingBox();
    if (s.touch) await page.touchscreen.tap(pb.x + pb.width / 2, pb.y + pb.height / 2);
    else await page.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2);
    await page.getByRole("button", { name: "Close colour palette" }).waitFor({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(300);
    const dialogs = await page.locator('[role="dialog"]').count();
    const which = await page.locator('[role="dialog"] h2').allInnerTexts();
    check(`${s.name}: opening the palette while the bell is open closes the bell`, dialogs === 1 && which[0] === "Site theme and colours", which.join(" + ") || "none open");
    await page.keyboard.press("Escape");
    await panelGone(page);
    check(`${s.name}: bell badge unchanged after all of the above`, (await visibleTrigger(page, "Notifications").innerText()).trim() === "2");
    check(`${s.name}: no page errors`, errors.length === 0, errors.slice(0, 2).join(" | "));
    await ctx.close();
  }

  // Reduced motion: still opens and closes (instantly)
  const { ctx, page } = await signedInPage(browser, { width: 390, height: 844 }, { touch: true, reduced: true });
  await visibleTrigger(page, "Notifications").click();
  await page.getByRole("button", { name: "Close notifications" }).click();
  check("reduced motion: panel closes and unmounts", await panelGone(page));
  await ctx.close();

  // Signed out: palette and menu still close (no bell)
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p2 = await ctx2.newPage();
  await p2.goto(BASE + "/", { waitUntil: "load" });
  await testPanel(p2, "signed out phone", "Settings: site theme", "Close colour palette", true);
  await testPanel(p2, "signed out phone", "Toggle menu", "Close menu", true);
  await ctx2.close();

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} / ${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
