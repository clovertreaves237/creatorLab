import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Topics (search) redesign, owner 2026-12-29: real data only, and the period is a filter, not a fixed 7 days. */
const T = await import("../src/lib/types/search.ts");
const read = (f) => fs.readFileSync(f, "utf8");
const engine = read("src/lib/search/engine.ts");
const route = read("src/app/api/search/route.ts");
const page = read("src/app/(main)/search/page.tsx");

test("Topics search", async (t) => {
  await t.test("1. Period filter: 24 h, 3, 7 (default), 14, 30 days; anything else falls back to 7", () => {
    assert.deepEqual([...T.SEARCH_PERIODS], [1, 3, 7, 14, 30]);
    assert.equal(T.DEFAULT_PERIOD, 7);
    assert.equal(T.isSearchPeriod("14"), true);
    assert.equal(T.isSearchPeriod("5"), false);
    assert.equal(T.isSearchPeriod(null), false);
    assert.ok(route.includes("const days = isSearchPeriod(rawDays) ? Number(rawDays) : DEFAULT_PERIOD;"));
  });

  await t.test("2. Both sources use the chosen period", () => {
    assert.ok(engine.includes("publishedAfter: new Date(Date.now() - days * DAY_MS).toISOString(),"), "YouTube");
    assert.ok(engine.includes("published in ${span} about"), "web search prompt");
    assert.ok(engine.includes("return seed.daysAgo <= days;"), "final filter");
    assert.ok(engine.includes("const key = `${q}|${nicheId}|${days}`;"), "cache per period");
    assert.doesNotMatch(engine, /WEEK_MS|daysAgo <= 7/, "no fixed 7 days left");
  });

  await t.test("3. Real data only: no invented publish dates", () => {
    assert.doesNotMatch(engine, /: new Date\(\)\.toISOString\(\);/, "a missing date is never stamped with today");
    assert.ok(engine.includes("// No real publish date = left out (never stamped with today's date)"));
    assert.ok(engine.includes("return [...grounded].some("), "only links Google Search actually returned");
  });

  await t.test("4. Page: period chips, honest empty state, no fixed '7-Day' wording, FR-23/24/25", () => {
    assert.ok(page.includes("options={SEARCH_PERIODS.map((p) => ({ value: String(p), label: t(PERIOD_LABEL[p]) }))}"));
    assert.ok(page.includes('t("Search the last {n} days", { n: longer })'), "one tap to widen the period");
    assert.doesNotMatch(page, /7-Day Topic Search|Last 7 Days|Last 7d|verified African/, "no fixed period or overclaiming copy");
    assert.ok(page.includes("{dateFmt(item.publishDate)}"), "the real date is shown");
    assert.ok(page.includes("if (period !== DEFAULT_PERIOD) params.set(\"days\", String(period));"), "kept in the address");
  });
});

test("Topics: Today / Yesterday follow the calendar date shown next to them", async () => {
  const E = await import("../src/lib/search/dates.ts");
  const now = Date.parse("2026-12-29T10:00:00Z");
  assert.equal(E.relative("2026-12-29T01:00:00Z", now), "Today");
  assert.equal(E.relative("2026-12-28T20:00:00Z", now), "Yesterday", "yesterday evening is not 'Today'");
  assert.equal(E.relative("2026-12-25T12:00:00Z", now), "4 days ago");
});
