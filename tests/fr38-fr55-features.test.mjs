import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("CreatorLab Requirements: Video Analysis (FR-38..43), Curator & Admin (FR-44..52), Privacy & Notices (FR-53..55)", async (t) => {
  // -------------------------------------------------------------
  // Test 1: Mobius Loaders Integration
  // -------------------------------------------------------------
  await t.test("1. Loaders: Mobius MP4 files and MobiusLoader component in brand colors", () => {
    assert.ok(fs.existsSync("public/loaders/mobius-loop.mp4"), "mobius-loop.mp4 must exist in public/loaders");
    assert.ok(fs.existsSync("public/loaders/mobius-ai.mp4"), "mobius-ai.mp4 must exist in public/loaders");

    const loaderSource = fs.readFileSync("src/components/ui/MobiusLoader.tsx", "utf8");
    assert.match(loaderSource, /variant\s*===\s*"ai"/, "Must support AI generator variant");
    assert.match(loaderSource, /mobius-ai\.mp4/, "Must serve mobius-ai.mp4 when ai is generating");
    assert.match(loaderSource, /mobius-loop\.mp4/, "Must serve mobius-loop.mp4 for general loading");
    // Sketchbook palette only: ink line, accent pencil tip, highlighter colours (defined in globals.css)
    const css = fs.readFileSync("src/app/globals.css", "utf8");
    assert.match(css, /\.sk-loader__draw[\s\S]*?stroke: var\(--ink\)/, "Loader line drawn in ink");
    assert.match(css, /\.sk-loader__tip[\s\S]*?fill: var\(--accent\)/, "Pencil tip in the brand accent");
    assert.match(css, /var\(--hl-yellow\)[\s\S]*var\(--hl-sky\)[\s\S]*var\(--hl-mint\)/, "Highlighter cycles through the palette");
    assert.doesNotMatch(loaderSource, /#38BDF8|#A3E635/i, "No off-palette cyan or lime");
  });

  // -------------------------------------------------------------
  // Test 2: FR-38 & FR-39 - 'Why this worked' Button & On-Demand Run
  // -------------------------------------------------------------
  await t.test("2. FR-38 & FR-39: 'Why this worked' button appears on each card, runs only on click", () => {
    const creatorsPageSource = ["src/components/feed/NicheFeed.tsx", "src/components/feed/MediaCard.tsx", "src/components/feed/WatchMode.tsx", "src/components/creators/VideoModal.tsx"].map((f) => fs.readFileSync(f, "utf8")).join("\n");
    const modalSource = fs.readFileSync("src/components/creators/VideoAnalysisModal.tsx", "utf8");

    // FR-38
    assert.match(creatorsPageSource, /Why this worked \(FR-38\)/, "Button 'Why this worked' must appear on video cards");

    // FR-39: nothing runs until the user clicks; the modal only fetches once it has a video (set by that click)
    assert.match(creatorsPageSource, /setAnalyzingVideo\(\{/, "Clicking sets analyzing video on-demand");
    assert.match(modalSource, /Runs only when opened \(FR-39\)/, "Documented: runs only when opened");
    assert.match(modalSource, /if \(video\) run\(\);/, "The analysis starts only for a clicked video");
    assert.match(modalSource, /if \(!video\) return null;/, "No video chosen = nothing rendered, nothing fetched");
  });

  // -------------------------------------------------------------
  // Test 3: FR-40 & FR-43 (changed with the video-insights work, 5e9116d): inputs and evidence
  // The browser sends only the video id; every fact is loaded on the server from CreatorLab's own data.
  // YouTube: Gemini reads the public video by URL (no file is uploaded). TikTok/unavailable: metadata only, labeled limited.
  // -------------------------------------------------------------
  await t.test("3. FR-40 & FR-43: only the video id comes from the browser; evidence is honest", async () => {
    const routeSource = fs.readFileSync("src/app/api/video-analysis/route.ts", "utf8");
    const modalSource = fs.readFileSync("src/components/creators/VideoAnalysisModal.tsx", "utf8");
    const coreSource = fs.readFileSync("src/lib/analysis/insight-core.ts", "utf8");
    const serverSource = fs.readFileSync("src/lib/analysis/insight-server.ts", "utf8");

    const bodyFields = [...new Set([...routeSource.matchAll(/body\??\.([a-zA-Z_]+)/g)].map((m) => m[1]))].sort();
    assert.deepEqual(bodyFields, ["regenerate", "videoId"], "Only the video id (and a staff-only regenerate flag) are read from the request");
    assert.match(routeSource, /\^\[A-Za-z0-9_-\]\{6,40\}\$/, "Video id is validated");
    assert.match(routeSource, /loadVideoFacts\(videoId\)/, "Facts are loaded on the server");
    assert.match(routeSource, /hasRole\(gate\.account\.role, "curator"\)/, "Only curators/admins can force a regeneration");
    assert.match(modalSource, /JSON\.stringify\(\{ videoId: video\.id, regenerate \}\)/, "The browser sends nothing else");
    assert.match(serverSource, /summarizeDescription/, "Long descriptions are summarized before use (FR-40)");

    // FR-43 (changed): a public YouTube URL is referenced; no file, audio or transcript is uploaded from CreatorLab
    assert.match(coreSource, /file_uri: `https:\/\/www\.youtube\.com\/watch\?v=\$\{v\.videoId\}`/, "YouTube is read by its public URL");
    assert.match(coreSource, /v\.platform === "youtube"/, "Only YouTube gets the video pass");
    assert.doesNotMatch(coreSource, /inline_data:[^}]*video\//, "No video bytes are ever uploaded");

    // Metadata-only analyses can never claim to know what is said
    const C = await import("../src/lib/analysis/insight-core.ts");
    const raw = {
      summary: "A short tip video.",
      hook: { quote: "Stop doing this", at: "0:01" },
      structure: [{ at: "0:05", label: "Tip" }],
      callToAction: { quote: "Follow", at: "0:50" },
      reasons: [{ reason: "Strong hook", evidence: "line 1", evidenceType: "transcript", confidence: "high" }],
      suggestions: ["a", "b", "c"],
      verdict: "Clear and useful.",
    };
    const meta = C.normalizeInsight(raw, "metadata", null);
    assert.equal(meta.reasons[0].evidenceType, "inference", "transcript evidence downgraded without the video");
    assert.equal(meta.hook, null);
    assert.equal(meta.callToAction, null);
    assert.deepEqual(meta.structure, []);
    const fromVideo = C.normalizeInsight(raw, "video", "the first 10 minutes");
    assert.equal(fromVideo.reasons[0].evidenceType, "transcript");
    assert.equal(fromVideo.hook.quote, "Stop doing this");
  });

  // -------------------------------------------------------------
  // Test 4: FR-41 & FR-42 - Analysis Output & Honest Evidence Note
  // FR-42's fixed sentence was replaced by a note that says what the analysis is actually based on.
  // -------------------------------------------------------------
  await t.test("4. FR-41 & FR-42: summary, reasons labeled 'likely', exactly 3 suggestions, verdict, evidence note", async () => {
    const modalSource = fs.readFileSync("src/components/creators/VideoAnalysisModal.tsx", "utf8");
    const C = await import("../src/lib/analysis/insight-core.ts");

    // FR-41: incomplete answers are refused, never shown half-done
    assert.throws(() => C.normalizeInsight({ summary: "x", reasons: [{ reason: "r" }], suggestions: ["a", "b"] }, "metadata", null), /incomplete/);
    assert.throws(() => C.normalizeInsight({ summary: "", reasons: [{ reason: "r" }], suggestions: ["a", "b", "c"] }, "metadata", null), /incomplete/);
    const ok = C.normalizeInsight(
      { summary: "s", reasons: Array.from({ length: 8 }, (_, i) => ({ reason: `r${i}` })), suggestions: ["a", "b", "c", "d"], verdict: "v" },
      "metadata",
      null
    );
    assert.equal(ok.suggestions.length, 3, "exactly 3 suggestions");
    assert.ok(ok.reasons.length <= 5, "at most 5 reasons");
    assert.equal(ok.verdict, "v");
    assert.equal(ok.reasons[0].confidence, "medium", "unknown confidence defaults to medium");

    // The modal shows each part, labels reasons 'likely', and always says what the analysis rests on
    assert.match(modalSource, /insight\.summary/);
    assert.match(modalSource, />(\{t\(")?likely/, "each reason labeled 'likely'");
    assert.match(modalSource, /3 tactical suggestions/);
    assert.match(modalSource, /insight\.verdict/);
    assert.match(modalSource, /Based on the video/, "evidence note for video-based analyses");
    assert.match(modalSource, /Limited analysis: based on metadata only\./, "evidence note for metadata-only analyses");
    assert.match(modalSource, /It does not claim what is said in the video\./);
  });

  // -------------------------------------------------------------
  // Test 5: FR-44 - Curator Add/Edit Creator & Criteria Recording
  // -------------------------------------------------------------
  await t.test("5. FR-44: Curators can add/edit creators, record criteria checked, set curated-by & curated-on", () => {
    const curatorPageSource = fs.readFileSync("src/app/(hidden)/curator/page.tsx", "utf8");
    const routeSource = fs.readFileSync("src/app/api/curator/creators/route.ts", "utf8");

    assert.match(curatorPageSource, /criteriaChecked/, "Curator form must capture criteria checked (FR-44)");
    assert.match(curatorPageSource, /curatedBy/, "Curator form must capture curated-by (FR-44)");
    assert.match(curatorPageSource, /curatedOn/, "Curator form must capture curated-on (FR-44)");
    assert.match(routeSource, /curated_by:/, "API route persists curated_by (FR-44)");
    assert.match(routeSource, /curated_on:/, "API route persists curated_on (FR-44)");
    assert.match(routeSource, /criteria_checked:/, "API route persists criteria_checked (FR-44)");
  });

  // -------------------------------------------------------------
  // Test 6: FR-45 - Curator Enter Video Data
  // -------------------------------------------------------------
  await t.test("6. FR-45: Curators can enter video data: title, desc, pub date, URL, views, likes, comments, check date", () => {
    const curatorPageSource = fs.readFileSync("src/app/(hidden)/curator/page.tsx", "utf8");
    const routeSource = fs.readFileSync("src/app/api/curator/videos/route.ts", "utf8");

    assert.match(curatorPageSource, /videoTitle/, "Curator form captures video title");
    assert.match(curatorPageSource, /publishDate/, "Curator form captures publish date");
    assert.match(curatorPageSource, /views/, "Curator form captures views");
    assert.match(curatorPageSource, /likes/, "Curator form captures likes");
    assert.match(curatorPageSource, /comments/, "Curator form captures comments");
    assert.match(curatorPageSource, /checkDate/, "Curator form captures check date");

    assert.match(routeSource, /\.from\("videos"\)[\s\S]*?\.upsert/, "API route stores video record (FR-45)");
    assert.match(routeSource, /\.from\("video_snapshots"\)[\s\S]*?\.insert/, "API route creates snapshot row (FR-48)");
  });

  // -------------------------------------------------------------
  // Test 7: FR-46, FR-47, FR-48 - Admin YouTube Refresh & Immutable Snapshots
  // -------------------------------------------------------------
  await t.test("7. FR-46..48: Manual YouTube refresh, window check (30d/14d), immutable snapshot rows", () => {
    const adminPageSource = fs.readFileSync("src/app/(hidden)/admin/page.tsx", "utf8");
    const refreshRouteSource = fs.readFileSync("src/app/api/admin/refresh/route.ts", "utf8");

    // FR-46: Trigger manual refresh from admin dashboard
    assert.match(adminPageSource, /Trigger Manual YouTube Refresh \(FR-46\)/, "Admin dashboard has trigger button");
    assert.match(adminPageSource, /handleTriggerRefresh/, "Admin dashboard invokes refresh handler");

    // FR-47: 30 days for YouTube; 14 days for TikTok
    assert.match(refreshRouteSource, /targetPlatform === "youtube" \? 30 : 14/, "Enforces 30-day (YouTube) and 14-day (TikTok) window (FR-47)");

    // FR-48: Insert new snapshot row per video, never overwritten
    assert.match(refreshRouteSource, /\.from\("video_snapshots"\)[\s\S]*?\.insert/, "Inserts new snapshot row on refresh (FR-48)");
    assert.doesNotMatch(refreshRouteSource, /\.from\("video_snapshots"\)[\s\S]*?\.update/, "Must NEVER update or overwrite existing snapshot rows (FR-48)");
  });

  // -------------------------------------------------------------
  // Test 8: FR-49 - User Role Management
  // -------------------------------------------------------------
  await t.test("8. FR-49: Admins can manage user roles and view user accounts", () => {
    const adminPageSource = fs.readFileSync("src/app/(hidden)/admin/page.tsx", "utf8");
    const usersRouteSource = fs.readFileSync("src/app/api/admin/users/route.ts", "utf8");

    assert.match(adminPageSource, /handleUpdateRole/, "Admin dashboard provides role update handler (FR-49)");
    assert.match(adminPageSource, /Current Role/, "Admin dashboard displays user account roles table (FR-49)");
    // FR-7/FR-49: roles change only through audited database functions (invite -> accept, or remove)
    assert.match(usersRouteSource, /rpc\("admin_invite_role"/, "API invites users to a role (FR-49)");
    assert.match(usersRouteSource, /rpc\("admin_remove_role"/, "API removes roles (FR-49)");
    assert.match(usersRouteSource, /requireRole\("admin"\)/, "Users API is restricted to admins (FR-6)");
    assert.doesNotMatch(usersRouteSource, /\.from\("profiles"\)[\s\S]*?\.update\(\{\s*role/, "Role column is never written directly");
  });

  // -------------------------------------------------------------
  // Test 9: FR-50 & FR-51 - Audit Log Kept for 1 Year
  // -------------------------------------------------------------
  await t.test("9. FR-50 & FR-51: Audit log records who, what, when, kept for 1 year, viewable by admins", () => {
    const adminPageSource = fs.readFileSync("src/app/(hidden)/admin/page.tsx", "utf8");
    const auditRouteSource = fs.readFileSync("src/app/api/admin/audit-log/route.ts", "utf8");

    assert.match(auditRouteSource, /oneYearAgo\.setFullYear\(oneYearAgo\.getFullYear\(\) - 1\)/, "Enforces 1-year retention query filter (FR-50)");
    assert.match(adminPageSource, /Audit Log Viewer \(FR-50, FR-51\)/, "Admin dashboard renders audit log viewer (FR-51)");
    assert.match(adminPageSource, /Retention: 1 Year \(FR-50\)/, "Displays retention notice (FR-50)");
  });

  // -------------------------------------------------------------
  // Test 10: FR-52 - Training Rules Updated Only via Repository
  // -------------------------------------------------------------
  await t.test("10. FR-52: Training rules updated only through repository, not through product", () => {
    const adminPageSource = fs.readFileSync("src/app/(hidden)/admin/page.tsx", "utf8");

    assert.match(adminPageSource, /Training rules shall be updated only through the repository, not through the product/, "Admin page declares FR-52 read-only governance");
    assert.match(adminPageSource, /Strictly Read-Only In Product/, "Strict repository governance badge visible");
  });

  // -------------------------------------------------------------
  // Test 11: FR-53 & FR-54 - Privacy Notice, Terms, and Gemini Training Rule Note in Footer
  // -------------------------------------------------------------
  await t.test("11. FR-53 & FR-54: Footer includes privacy notice, terms link, and Gemini training rule note", () => {
    const footerSource = fs.readFileSync("src/components/layout/Footer.tsx", "utf8");

    // FR-53
    assert.match(footerSource, /href="\/privacy"/, "Footer must have privacy link (FR-53)");
    assert.match(footerSource, /href="\/terms"/, "Footer must have terms link (FR-53)");

    // FR-54
    assert.match(footerSource, /Gemini generates your scripts strictly from CreatorLab/, "Footer must display FR-54 note on Gemini generation rules");
  });

  // -------------------------------------------------------------
  // Test 12: FR-55 - Sign-Up Flow Shows Data Collected and Why
  // -------------------------------------------------------------
  await t.test("12. FR-55: Sign-up flow shows what data is collected and why (Cameroon Law No. 2024/017)", () => {
    const signUpSource = fs.readFileSync("src/components/auth/SignUpForm.tsx", "utf8");
    const noticeModalSource = fs.readFileSync("src/components/auth/DataNoticeModal.tsx", "utf8");

    assert.match(signUpSource, /DataNoticeModal|What data is collected and why/, "Sign-up form links to data collection notice (FR-55)");
    assert.match(noticeModalSource, /FR-55: The sign-up flow shall show what data is collected and why/, "Notice modal specifies what is collected and why (FR-55)");
    assert.match(noticeModalSource, /Law No\. 2024\/017/, "Complies with Cameroon data protection law");
  });
});
