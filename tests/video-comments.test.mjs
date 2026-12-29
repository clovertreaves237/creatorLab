import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Tagged comments on curated videos + sharing a video inside CreatorLab (2026-12-29). */
const C = await import("../src/lib/comments/shared.ts");
const read = (f) => fs.readFileSync(f, "utf8");
const sql = read("supabase/migrations/20261211000001_video_comments.sql");
const thread = read("src/components/comments/VideoComments.tsx");
const share = read("src/components/share/ShareButton.tsx");
const modal = read("src/components/creators/VideoModal.tsx");
const creators = read("src/components/feed/NicheFeed.tsx");
const postApi = read("src/app/api/videos/[id]/comments/route.ts");
const oneApi = read("src/app/api/comments/[id]/route.ts");
const videoApi = read("src/app/api/videos/[id]/route.ts");

test("Video comments and sharing", async (t) => {
  await t.test("1. Every comment has one tag and stays short, text only, about the video", () => {
    assert.deepEqual([...C.COMMENT_TAGS], ["hook", "structure", "try", "question"]);
    assert.equal(C.validateComment("hook", "  The first line asks a question.  ").ok, true);
    assert.equal(C.validateComment("hook", "  The first line asks a question.  ").body, "The first line asks a question.");
    assert.equal(C.validateComment(null, "Good hook").ok, false, "a tag is required");
    assert.equal(C.validateComment("random", "Good hook").ok, false);
    assert.equal(C.validateComment("hook", " a ").ok, false, "too short");
    assert.equal(C.validateComment("hook", "ab ".repeat(168)).ok, false, "too long");
    assert.equal(C.validateComment("try", "ab ".repeat(166) + "ab").ok, true);
    for (const link of ["see https://spam.example", "go to www.example.org", "visit mysite.com now"]) {
      assert.equal(C.validateComment("question", link).ok, false, link);
    }
    assert.equal(C.validateComment("structure", "Step 1.\n\n\n\n\nStep 2.").body, "Step 1.\n\nStep 2.", "blank lines collapse");
  });

  await t.test("2. Share link opens the exact video on CreatorLab, never YouTube", () => {
    assert.equal(C.videoShareUrl("https://creator-lab-beta.vercel.app/", "tech-news", "abc123XYZ_-"), "https://creator-lab-beta.vercel.app/niches/tech-news/v/abc123XYZ_-");
    assert.equal(C.isVideoId("dQw4w9WgXcQ"), true);
    assert.equal(C.isVideoId("7301234567890123456"), true);
    assert.equal(C.isVideoId("../etc"), false);
    // Redesign Phase 3: phone share menu, else a small menu with WhatsApp, Copy link (toast) and More options
    assert.ok(share.includes("await navigator.share({ title, text: text(), url: url() });"), "phones: the phone's own share menu");
    assert.ok(share.includes("await navigator.clipboard.writeText(text);"), "copy the link");
    assert.ok(share.includes('toast(t("Link copied"));'), "instant feedback");
    assert.ok(share.includes("href={whatsappShareUrl(text(), url())}"), "quick WhatsApp share");
    assert.equal(C.whatsappShareUrl("Look", "https://x.test/niches/a/v/b"), "https://wa.me/?text=Look%20https%3A%2F%2Fx.test%2Fniches%2Fa%2Fv%2Fb");
    assert.match(share, /AbortError/, "closing the share menu is not an error");
    assert.match(share, /track\("video_shared"/);
  });

  await t.test("3. Shared links: the page opens that video, keeps it through niche redirects, and cleans the address on close", () => {
    assert.match(creators, /const sharedVideoId = searchParams\.get\("video"\);/);
    assert.match(creators, /fetch\(`\/api\/videos\/\$\{encodeURIComponent\(sharedVideoId\)\}`/);
    assert.ok(read("src/app/(main)/creators/page.tsx").includes("redirect(nicheFeedPath(niche, video))"), "old /creators?niche=&video= links keep their video");
    assert.ok(read("src/app/(main)/niches/page.tsx").includes("redirect(nicheFeedPath(target, video))"), "a video link without a niche opens on the user's niche");
    assert.match(creators, /q\.delete\("video"\);/);
    assert.match(creators, /nicheId=\{selectedVideo\?\.nicheId \|\| activeNiche\.id\}/, "comments follow the video's own niche");
    assert.match(videoApi, /requireRole\("user"\)/);
    assert.match(videoApi, /Subscribe to open this video\./, "locked videos never leave the server when payments are on");
  });

  await t.test("4. Database: signed-in read, niche members post, authors delete, staff hide (audited)", () => {
    assert.match(sql, /references public\.videos\(video_id\) on delete cascade/);
    assert.match(sql, /check \(tag in \('hook', 'structure', 'try', 'question'\)\)/);
    assert.match(sql, /char_length\(trim\(body\)\) between 2 and 500/);
    assert.match(sql, /join public\.user_niches un on un\.niche_id = c\.niche_id and un\.user_id = auth\.uid\(\)/);
    assert.match(sql, /public\.can_comment_on_video\(video_id\)\);/);
    assert.match(sql, /revoke all on public\.video_comments from anon;/);
    assert.match(sql, /using \(hidden_at is null or user_id = auth\.uid\(\) or public\.is_curator\(\)\)/);
    assert.match(sql, /not exists \(select 1 from public\.video_comments c where c\.id = comment_id and c\.user_id = auth\.uid\(\)\)/, "no reporting your own comment");
    assert.match(sql, /if not public\.is_curator\(\) then raise exception/);
    assert.match(sql, /'comment_hidden' else 'comment_shown'/);
    assert.doesNotMatch(sql, /\bdrop table\b|\balter table public\.(videos|creators|profiles)\b/i, "additive only");
  });

  await t.test("5. API: validated, rate limited, staff-only moderation", () => {
    assert.match(postApi, /validateComment\(body\?\.tag, body\?\.body\)/);
    assert.match(postApi, /takeToken\(`comment:\$\{gate\.account\.userId\}`, 20/);
    assert.match(postApi, /Add this niche to your niches to join the discussion\./);
    assert.match(oneApi, /if \(!hasRole\(gate\.account\.role, "curator"\)\)/);
    assert.match(oneApi, /isReportReason\(body\.reason\)/);
  });

  await t.test("6. UI: thread in the video window, filter by tag, count + share on every card", () => {
    assert.match(modal, /<VideoComments/);
    assert.match(modal, /<ShareVideoButton[^>]*variant="icon"/);
    assert.ok(thread.includes('role="toolbar" aria-label={t("Filter comments")}'));
    assert.match(thread, /Add \{niche\} to your niches to join this discussion\./);
    assert.ok(creators.includes("onComments={() => setWatchSheet({ video: item.video, creator: item.creator })}"), "comments open in a sheet");
    assert.match(creators, /\/api\/comments\/counts\?ids=/);
    for (const f of [thread, share]) {
      assert.doesNotMatch(f, /gradient|backdrop-blur|Sparkles|animate-pulse|hover:scale|#[0-9a-f]{6}\b/i, "sketchbook rules");
    }
  });

  await t.test("7. Time labels", () => {
    const now = Date.parse("2026-12-29T12:00:00Z");
    assert.equal(C.timeAgo("2026-12-29T11:59:30Z", now).unit, "now");
    assert.deepEqual(C.timeAgo("2026-12-29T11:15:00Z", now).n, 45);
    assert.equal(C.timeAgo("2026-12-29T09:00:00Z", now).unit, "h");
    assert.equal(C.timeAgo("2026-12-20T09:00:00Z", now).unit, "d");
    assert.equal(C.timeAgo("2026-10-01T09:00:00Z", now).unit, "date");
  });
});
