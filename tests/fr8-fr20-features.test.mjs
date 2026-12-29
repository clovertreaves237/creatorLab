import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("CreatorLab Functional Requirements: Niche Preferences (FR-8..12) & Creator Browsing (FR-13..20)", async (t) => {
  // Test 1: FR-8 - Five Niches Allow-List
  await t.test("1. FR-8: Five Niches Defined in One Place with Demo Niche", () => {
    const nichesSource = fs.readFileSync("src/lib/constants/niches.ts", "utf8");
    assert.match(nichesSource, /branding-marketing/, "Must include branding-marketing");
    assert.match(nichesSource, /faceless-content/, "Must include faceless-content");
    assert.match(nichesSource, /startups-founders/, "Must include startups-founders");
    assert.match(nichesSource, /tech-news/, "Must include tech-news");
    assert.match(nichesSource, /content-creation/, "Must include content-creation");
    assert.match(nichesSource, /isLiveDemo: true/, "Branding & marketing must be live demo niche");
  });

  // Test 2: FR-9 & FR-12 - Save and Remove Niche Preferences
  await t.test("2. FR-9 & FR-12: Save and Remove Niche Preferences in user_niches", () => {
    // Redesign Phase 1: the niche picker (first visit and "Change niche")
    const nichesPageSource = fs.readFileSync("src/components/niches/NichePicker.tsx", "utf8");
    assert.match(nichesPageSource, /toggleSaveNiche/, "Must contain toggleSaveNiche function");
    assert.match(nichesPageSource, /\.from\("user_niches"\)[\s\S]*?\.insert/, "FR-9: Must insert into user_niches");
    assert.match(nichesPageSource, /\.from\("user_niches"\)[\s\S]*?\.delete/, "FR-12: Must delete from user_niches");
    assert.match(nichesPageSource, /Keep at least one niche/, "FR-12: the last niche cannot be removed");
  });

  // Test 3: FR-10 & FR-11 - Open Saved Niche and 1-Click Switcher (redesign Phase 1: header switcher)
  await t.test("3. FR-10 & FR-11: Niche Switcher Without Losing Saved List", () => {
    const page = fs.readFileSync("src/app/(main)/niches/page.tsx", "utf8");
    const switcher = fs.readFileSync("src/components/niches/NicheSwitcher.tsx", "utf8");
    // FR-10: /niches opens straight on a saved niche's feed; the picker only without one or on "Change niche"
    assert.ok(page.includes("if (!changing && target) redirect(nicheFeedPath(target, video));"));
    // FR-11: the header switcher lists only the user's own niches and goes to the feed in one tap
    assert.ok(switcher.includes("const mine = ALLOWED_NICHES.filter((n) => saved.includes(n.id));"), "Switcher is limited to the user's niches");
    assert.ok(switcher.includes("router.push(nicheFeedPath(id));"), "1-click navigation, no picker page in between");
    assert.ok(switcher.includes('toast(t("Now viewing {niche}"'), "confirmation toast");
    // Owner 2026-12-29: the one niche switcher sits at the far right of the feed, above Feed / Watch (not in the navbar)
    assert.ok(fs.readFileSync("src/components/feed/NicheFeed.tsx", "utf8").includes('<NicheSwitcher className="ml-auto" />'));
    assert.doesNotMatch(fs.readFileSync("src/components/layout/Header.tsx", "utf8"), /<NicheSwitcher/);
  });

  // Test 4: FR-13 - Two Groups with 9 Creators Each
  await t.test("4. FR-13: Real curated creators in two groups (YouTube & TikTok), no hard-coded creators", () => {
    const creatorsSource = fs.readFileSync("src/lib/constants/creators.ts", "utf8");
    const creatorsPageSource = ["src/components/feed/NicheFeed.tsx", "src/components/feed/MediaCard.tsx", "src/components/feed/WatchMode.tsx", "src/components/creators/VideoModal.tsx"].map((f) => fs.readFileSync(f, "utf8")).join("\n");

    assert.doesNotMatch(creatorsSource, /YOUTUBE_CREATORS_RAW|TIKTOK_CREATORS_RAW|CURATOR_PROFILES/, "No invented creators or curators");
    // Creators come from the database, read on the server and filtered by plan (/api/outliers)
    assert.match(["src/app/api/outliers/route.ts", "src/lib/outliers/server.ts"].map((f) => fs.readFileSync(f, "utf8")).join("\n"), /\.from\("creators"\)/, "Creators come from the database");
    assert.match(creatorsPageSource, /fetch\(`\/api\/outliers\?\$\{q\}`/, "Creators page loads them from the server route");
    assert.doesNotMatch(creatorsPageSource, /getCuratedCreatorsForNiche/, "No baseline/demo creators merged in");
    // Redesign Phase 2: the two groups are filter chips with their counts (all cards in the niche)
    assert.ok(creatorsPageSource.includes('{ value: "youtube", label: "YouTube", count: feeds.youtube ? youtubeTotal : undefined }'), "YouTube group count visible");
    assert.ok(creatorsPageSource.includes('{ value: "tiktok", label: "TikTok", count: feeds.tiktok ? tiktokTotal : undefined }'), "TikTok group count visible");
    assert.ok(fs.existsSync("scripts/build-creators-seed.cjs"), "Source-list importer exists");
  });

  // Test 5: FR-14 & FR-15 - Creator Card Metadata & Ranking Score
  await t.test("5. FR-14 & FR-15: Creator Metadata & Engagement Score Ranking", () => {
    const creatorsSource = fs.readFileSync("src/lib/constants/creators.ts", "utf8");
    const creatorsPageSource = ["src/components/feed/NicheFeed.tsx", "src/components/feed/MediaCard.tsx", "src/components/feed/WatchMode.tsx", "src/components/creators/VideoModal.tsx"].map((f) => fs.readFileSync(f, "utf8")).join("\n");

    // FR-14 fields
    assert.match(creatorsPageSource, /creator\.display_name/, "Must show display_name");
    assert.match(creatorsPageSource, /creator\.followers_formatted/, "Must show follower count");
    assert.match(creatorsPageSource, /creator\.followers_checked_on/, "Must show check date");
    assert.match(creatorsPageSource, /creator\.profile_url/, "Must link to profile URL");

    // FR-15 ranking score formula
    assert.match(creatorsSource, /computeScore/, "Must compute engagement ranking score");
    assert.match(creatorsSource, /views \+ likes \* 10 \+ comments \* 20/, "Score formula must match (views*1 + likes*10 + comments*20)");
    assert.match(creatorsSource, /sort\(\(a, b\) => b\.score - a\.score\)/, "Must sort descending by score");
  });

  // Test 6: FR-17 - Duration Filter Tabs
  await t.test("6. FR-17: Duration Tabs ('Last 14 days' TikTok, 'Last 30 days' YouTube, 'Best performing' both)", () => {
    const creatorsPageSource = ["src/components/feed/NicheFeed.tsx", "src/components/feed/MediaCard.tsx", "src/components/feed/WatchMode.tsx", "src/components/creators/VideoModal.tsx"].map((f) => fs.readFileSync(f, "utf8")).join("\n");
    // ON HOLD (owner decision 2026-12-29): the period switch was removed from the interface; a future model will
    // handle periods. The feed keeps its default (each creator's best-performing videos), and no page mentions the switch.
    assert.ok(creatorsPageSource.includes('const durationTab = "best" as "best" | "recent";'), "default kept: best-performing videos");
    assert.doesNotMatch(creatorsPageSource, /label=\{t\("Which videos"\)\}|setDurationTab/, "no period switch on screen");
    assert.doesNotMatch(fs.readFileSync("src/lib/help/articles.ts", "utf8"), /Best Performing shows/, "help no longer describes it");
  });

  // Test 7: FR-18 & FR-19 - Video Cards, Stats Block, and Embedded Player
  await t.test("7. FR-18 & FR-19: Video Cards & On-Page Embedded Player", () => {
    const videoModalSource = fs.readFileSync("src/components/creators/VideoModal.tsx", "utf8");
    assert.match(videoModalSource, /video\.title/, "Must render video title");
    assert.match(videoModalSource, /video\.short_description/, "Must render short description");
    assert.match(videoModalSource, /video\.publish_date/, "Must render publish date");
    assert.match(videoModalSource, /video\.stats\.as_of/, "Must render as-of date");

    // FR-19: Embeds on CreatorLab page
    assert.match(videoModalSource, /iframe/, "Must render iframe player on page");
    assert.match(videoModalSource, /embed_url/, "Must embed video URL directly");
  });

  // Test 8: FR-20 - Platform Hidden Stat Handling
  await t.test("8. FR-20: 'Hidden' Stat Display When Platform Hides Metric", () => {
    const videoModalSource = fs.readFileSync("src/components/creators/VideoModal.tsx", "utf8");
    const creatorsPageSource = ["src/components/feed/NicheFeed.tsx", "src/components/feed/MediaCard.tsx", "src/components/feed/WatchMode.tsx", "src/components/creators/VideoModal.tsx"].map((f) => fs.readFileSync(f, "utf8")).join("\n");

    assert.match(videoModalSource, /video\.stats\.views !== null[\s\S]*?Hidden/, "Modal must display 'Hidden' when views are null");
    assert.match(videoModalSource, /video\.stats\.likes !== null[\s\S]*?Hidden/, "Modal must display 'Hidden' when likes are null");
    assert.match(videoModalSource, /video\.stats\.comments !== null[\s\S]*?Hidden/, "Modal must display 'Hidden' when comments are null");
    assert.match(creatorsPageSource, /Hidden/, "Creator grid video cards must handle Hidden stats");
  });
});
