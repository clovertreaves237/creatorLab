import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Redesign Phase 3: stable links, sharing, comment replies and edits. */
const C = await import("../src/lib/comments/shared.ts");
const read = (f) => fs.readFileSync(f, "utf8");
const sql = read("supabase/migrations/20261213000001_comment_replies_edits.sql");
const page = read("src/app/(main)/niches/[niche]/v/[id]/page.tsx");
const mw = read("src/middleware.ts");
const thread = read("src/components/comments/VideoComments.tsx");
const postApi = read("src/app/api/videos/[id]/comments/route.ts");

test("Linking, sharing, commenting (Phase 3)", async (t) => {
  await t.test("1. Every video has a stable link that opens for signed-out visitors too", () => {
    assert.equal(C.videoShareUrl("https://creator-lab-beta.vercel.app", "tech-news", "abc123XYZ_-"), "https://creator-lab-beta.vercel.app/niches/tech-news/v/abc123XYZ_-");
    const re = /^\/niches\/[a-z0-9-]+\/v\/[A-Za-z0-9_-]{6,40}\/?$/;
    assert.ok(mw.includes(String.raw`const isSharedVideo = /^\/niches\/[a-z0-9-]+\/v\/[A-Za-z0-9_-]{6,40}\/?$/.test(path);`));
    assert.ok(re.test("/niches/tech-news/v/abc123XYZ_-") && !re.test("/niches/tech-news") && !re.test("/niches/tech-news/v/../x"));
    assert.ok(mw.includes('(path.startsWith("/niches") && !isSharedVideo)'), "only that page is public; the feed still needs sign-in");
  });

  await t.test("2. Signed in: opens in the feed (close returns to it); signed out: plays with a sign-up prompt", () => {
    assert.ok(page.includes("if (user) redirect(nicheFeedPath(one.nicheId, id));"));
    assert.ok(page.includes("<PublicVideo"));
    assert.ok(page.includes("if (one.nicheId !== niche) redirect("), "the video's own niche in the address");
    assert.match(read("src/components/feed/PublicVideo.tsx"), /signup\?redirect=/);
    assert.match(read("src/app/(main)/onboarding/page.tsx"), /creatorlab:after-signup/, "after sign-up and setup, the shared video opens");
  });

  await t.test("3. Link previews: title, description and picture (Open Graph)", () => {
    assert.ok(page.includes("export async function generateMetadata"));
    assert.ok(page.includes('openGraph: { type: "video.other", title, description, images, siteName: "CreatorLab" }'));
    assert.ok(page.includes('twitter: { card: images ? "summary_large_image" : "summary"'));
  });

  await t.test("4. Share: phone menu, WhatsApp, copy link with a toast", () => {
    const share = read("src/components/share/ShareButton.tsx");
    assert.ok(share.includes("whatsappShareUrl"));
    assert.ok(share.includes('toast(t("Link copied"));'));
    assert.ok(share.includes('matchMedia("(pointer: coarse)")'));
  });

  await t.test("5. Comments: one level of replies, edit own, abuse limits", () => {
    assert.match(sql, /add column if not exists parent_id uuid references public\.video_comments\(id\) on delete cascade/);
    assert.match(sql, /Replies go under the first comment, not under another reply\./, "one level only");
    assert.match(sql, /p\.video_id <> new\.video_id/, "same video");
    assert.match(sql, /where id = p_id and user_id = auth\.uid\(\)/, "only the author edits");
    assert.doesNotMatch(sql, /drop table|delete from public\.video_comments/i, "additive");
    assert.ok(postApi.includes('if (dup && dup.length) return NextResponse.json({ error: "You already posted this." }'), "same text twice refused");
    assert.ok(postApi.includes("takeToken(`comment:${gate.account.userId}`, 20"), "rate limit");
    assert.ok(read("src/app/api/comments/[id]/route.ts").includes('db.rpc("edit_video_comment"'));
    assert.ok(thread.includes("const repliesOf = (id: string) =>"));
    assert.ok(thread.includes("!isReply && canComment &&"), "no reply to a reply");
    assert.ok(thread.includes('window.setInterval(() => document.visibilityState === "visible" && load(true), 20000)'), "near real time");
  });

  await t.test("6. Text is cleaned: invisible characters out, long runs shortened, no links", () => {
    assert.equal(C.cleanCommentText("Hi​ there"), "Hi there");
    assert.equal(C.cleanCommentText("Wowwwwwwwwwwwwwww"), "Wowww");
    assert.equal(C.validateCommentBody("see www.spam.com").ok, false);
    assert.equal(C.validateCommentBody("A good reply").ok, true);
  });
});
