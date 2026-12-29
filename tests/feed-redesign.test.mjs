import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Redesign Phase 2: the feed (video-first cards, Feed / Watch modes, learning layer, saved and watched). */
const T = await import("../src/lib/learning/tracks.ts");
const read = (f) => fs.readFileSync(f, "utf8");
const card = read("src/components/feed/MediaCard.tsx");
const feed = read("src/components/feed/NicheFeed.tsx");
const watch = read("src/components/feed/WatchMode.tsx");
const sql = read("supabase/migrations/20261212000001_learning_layer_saved_watched.sql");

test("Feed redesign (Phase 2)", async (t) => {
  await t.test("1. Short numbers: 1.9M, 21.3K; hidden stays hidden", () => {
    assert.equal(T.compactCount(1_900_000), "1.9M");
    assert.equal(T.compactCount(21_300), "21.3K");
    assert.equal(T.compactCount(4_063_336), "4.1M");
    assert.equal(T.compactCount(131_845), "132K");
    assert.equal(T.compactCount(950), "950");
    assert.equal(T.compactCount(null), null, "FR-20: a hidden number is never shown as 0");
  });

  await t.test("2. Up next in this track and track progress come only from curator data", () => {
    const vids = [{ id: "a", track: "hook" }, { id: "b", track: "story" }, { id: "c", track: "hook" }, { id: "d", track: "hook" }, { id: "e", track: null }];
    assert.deepEqual(T.upNextInTrack(vids, "c").map((v) => v.id), ["d", "a"]);
    assert.deepEqual(T.upNextInTrack(vids, "e"), [], "no track = no suggestions (nothing invented)");
    assert.deepEqual(T.trackProgress(vids, new Set(["a", "d"]), "hook"), { total: 3, watched: 2 });
  });

  await t.test("3. Migration 19 is additive; saved and watched are private to each user", () => {
    assert.match(sql, /add column if not exists curator_note text/);
    assert.match(sql, /track in \('hook', 'storytelling', 'retention', 'offers', 'editing'\)/);
    assert.match(sql, /char_length\(curator_note\) <= 160/);
    assert.equal((sql.match(/using \(user_id = auth\.uid\(\)\) with check \(user_id = auth\.uid\(\)\)/g) || []).length, 2);
    assert.doesNotMatch(sql, /\bdrop table\b|\bupdate public\.videos\b|niche_id/i, "no stored data changed, no niche moved");
    assert.match(["src/app/api/outliers/route.ts", "src/lib/outliers/server.ts"].map((f) => fs.readFileSync(f, "utf8")).join("\n"), /if \(first\.error && \/curator_note\|track\|column\/i\.test/, "works before the migration");
  });

  await t.test("4. Card order: thumbnail, title, creator, numbers, tags, why it's here, actions; staff actions in a menu", () => {
    const order = ["<ThumbImage", "line-clamp-2 text-title text-ink [overflow-wrap:anywhere]", "<Avatar", "{n} views", "TRACK_TONE[track]", "video.curator_note &&", 'variant="highlight"', '{t("Make my own version")}'].map((k) => card.indexOf(k));
    order.forEach((i, n) => assert.ok(i > 0 && (n === 0 || i > order[n - 1]), `order at ${n}`));
    assert.ok(card.includes("{p.canManage && ("), "Edit / Delete only for curators and admins");
    assert.ok(card.includes("<Menu"), "in the overflow menu");
    assert.ok(card.includes("extraTags > 0"), "+N for extra tags");
    assert.ok(card.includes("{video.curator_note && ("), "Why it's here only when a curator wrote one");
  });

  await t.test("5. Watch mode: one player at a time, data saver, closes every way, mode remembered", () => {
    assert.ok(watch.includes("const play = isActive && (!dataSaver || tapped === video.id);"), "only the video on screen plays");
    assert.ok(read("src/lib/data-saver.ts").includes("Boolean(conn?.saveData)") && watch.includes("useDataSaver"), "respects the phone's data saver");
    assert.ok(watch.includes("snap-y snap-mandatory"));
    assert.ok(watch.includes("useDismiss(true, onClose)"), "Escape and Back");
    assert.ok(feed.includes('localStorage.setItem("creatorlab:view-mode", m);'));
    assert.ok(feed.includes("<WatchMode"));
  });

  await t.test("6. Filters, saved and watched, phones without a duplicate niche title", () => {
    assert.ok(feed.includes('<h1 className="sr-only md:hidden">'), "owner: no niche name twice on phones");
    assert.ok(feed.includes('fetch("/api/library"'));
    assert.ok(feed.includes("markWatched(video.id);"), "watched when a video is opened");
    assert.ok(feed.includes("tracksHere.map((tr) =>"), "track chips only for tracks that have videos");
    assert.ok(feed.includes("<Modal"), "deleting asks first");
  });

  await t.test("7. Sketchbook rules hold in the new feed", () => {
    for (const f of [card, watch]) {
      assert.doesNotMatch(f, /gradient|backdrop-blur|Sparkles|animate-pulse|hover:scale|#[0-9a-fA-F]{6}\b/);
      assert.doesNotMatch(f, /\b(red|amber|green|blue|gray|slate)-\d{3}\b/);
    }
  });
});
