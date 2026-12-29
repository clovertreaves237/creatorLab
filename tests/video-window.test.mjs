import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Videos play on CreatorLab, every way out works, and "Why this worked" / the pen icon find the video (2026-12-05). */
const read = (f) => fs.readFileSync(f, "utf8");
const player = read("src/components/creators/YouTubePlayer.tsx");
const modal = read("src/components/creators/VideoModal.tsx");
const analysis = read("src/components/creators/VideoAnalysisModal.tsx");
const dismiss = read("src/components/ui/useDismiss.ts");
const page = ["src/components/feed/NicheFeed.tsx", "src/components/feed/MediaCard.tsx", "src/components/feed/WatchMode.tsx"].map(read).join("\n");
const insight = read("src/lib/analysis/insight-server.ts");
const { FR } = await import("../src/lib/i18n/fr.ts");

test("Video window and video buttons", async (t) => {
  await t.test("1. YouTube plays on CreatorLab (privacy player, inline on phones) in the window and in the card", () => {
    assert.match(player, /host: "https:\/\/www\.youtube-nocookie\.com"/);
    assert.match(player, /playsinline: 1/);
    assert.match(modal, /<YouTubePlayer /);
    assert.match(page, /<YouTubePlayer /);
    assert.doesNotMatch(modal + page, /src=\{`\$\{(video|mainVideo)\.embed_url\}\?autoplay=1/, "no raw YouTube iframes left");
  });

  await t.test("2. A channel that blocks other websites gets a CreatorLab notice, not YouTube's dead end", () => {
    assert.match(player, /e\.data === 101 \|\| e\.data === 150 \? "not-embeddable"/);
    assert.match(player, /target="_blank"[\s\S]*rel="noopener noreferrer"/, "YouTube opens in a new tab; CreatorLab stays open");
    for (const k of ["Open on YouTube (new tab)", "CreatorLab stays open. You can also close this and pick another video.", "Close video", "Hide Player"]) assert.ok(FR[k], k);
  });

  await t.test("3. Every way out: X always visible, tap outside, Escape, phone Back button", () => {
    assert.match(modal, /min-w-0 flex-1 truncate/, "the title shrinks so the X is never pushed off the screen");
    assert.match(modal, /aria-label=\{t\("Close video"\)\}[\s\S]*h-11 w-11/);
    assert.match(modal, /if \(e\.target === e\.currentTarget\) close\(\)/);
    assert.match(analysis, /if \(e\.target === e\.currentTarget\) close\(\)/);
    assert.match(dismiss, /addEventListener\("popstate", onPop\)/);
    assert.match(dismiss, /e\.key === "Escape" && stack\[stack\.length - 1\] === id/);
    assert.match(dismiss, /ignoreNextPop = true;\s*window\.history\.back\(\)/, "closing the top window never closes the one underneath");
  });

  await t.test("4. 'Why this worked' and the pen icon find the video even when the service key is rejected", () => {
    assert.match(insight, /if \(!r\.error\) return r\.data;[\s\S]*const r = await run\(await createClient\(\)\)/);
    assert.doesNotMatch(insight, /async function db\(\)/);
  });

  await t.test("5. Both 'draft from this video' buttons open the same Creator Engine draft", () => {
    assert.match(modal, /\/script-generator\?fromVideo=\$\{encodeURIComponent\(video\.id\)\}/);
    assert.match(page, /\/script-generator\?fromVideo=\$\{encodeURIComponent\(video\.id\)\}/, "card and watch mode: Make my own version");
    assert.doesNotMatch(modal, /script-generator\?topic=/);
  });
});
