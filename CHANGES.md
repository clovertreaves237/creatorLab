# CreatorLab change log (open-platform update)

A running record of every change made on the local branch `open-platform-updates`.
Nothing here is pushed to GitHub or deployed until the owner approves.
Newest entries at the top of each section.

---

## Decisions (owner answers, 2026-12-02)

| # | Question | Decision |
|---|---|---|
| 1 | Script limit while payments are paused | 20 scripts per user per day, editable in the admin portal (`open_daily_script_limit`). Admins unlimited, 0 = no limit. |
| 2 | Storing chats and scripts (conflicts with SRS FR-33 "zero storage of notes") | Allowed. Chats and scripts will be stored; the privacy notice is updated and users get view and delete controls (Phase 2 and 4). Until then FR-33 behaviour is unchanged. |
| 3 | Fapshi webhook while paused | Stays on, so a payment started before the pause is still recorded and granted. Nothing else payment-related runs. |
| 4 | Terms / Privacy payment text | Hidden while `PAYMENTS_ENABLED` is off; returns automatically when it is turned on. |
| 5 | Where new SQL migrations run | The live Supabase project. Every migration must be additive and safe for the current live site. |
| 6 | "Switch niche everywhere" / default niche | No default niche. The niche shown always follows each user's own saved niches and personalization. No `primary_niche` column. "Everywhere" in the Creator Engine switcher = remembered on the device, so Creators and the Creator Engine open on it. |
| 7 | Viewing on a phone without deploying | A Cloudflare quick tunnel to a local production build (works on any network, shareable link). |
| – | Plan approval | 6-phase plan approved; work on `open-platform-updates`, one local commit per phase, owner approves each phase. |

---

## 2026-12-29: UI redesign released (owner: "push now to github")
- The `ui-redesign` branch (phases 0-5, the owner review, TikTok player fix, Topics rebuild) merged into `main` and
  pushed; Vercel deploys `main` to https://creator-lab-beta.vercel.app. Migrations 18, 19 and 20 were already applied on
  live. No new environment variables are needed.
- To check on the live site: TikTok videos play on the page (the test tunnel domain may have been refused by TikTok);
  then publish the What's new draft (`docs/whats-new-redesign-draft.md`) from Admin -> Announcements.

## 2026-12-29: Topics (search) rebuilt: real data, a period filter (owner request)
**Owner:** "restyle it to capture real data ... as for the seven days, we should have a filter there and not a static value."
- **Period filter:** 24 hours, 3, 7 (default), 14 or 30 days (`SEARCH_PERIODS`, `?days=` on `/api/search` and in the page
  address). YouTube's date limit, the web-search prompt, the filters and the cache all follow it; no fixed 7 days left.
- **Real data only:** a web article without a real publish date is now left out (it used to be stamped with today's date
  and shown as "Today"). Only YouTube videos and links Google Search actually returned. "Today / Yesterday / N days
  ago" follow the calendar date shown next to them (`src/lib/search/dates.ts`; yesterday evening was "Today").
- **Page restyled** (`src/app/(main)/search/page.tsx`): title Topics, one search box, chips for niche (when you have
  several), period and source type, Newest first / By source, result cards with source, type, real date, title link
  (new tab), snippet, "Use in Creator Engine" and "Copy snippet"; honest empty state with one tap to a longer period;
  overclaiming copy removed ("verified African & global creator media"). Landing text and plan list updated.
- Note shown today: articles, blogs and newsletters need Google Search in the Gemini plan; without it the page shows
  real YouTube videos only.
- Help Center topic "Topics" (English + French). `tests/topics-search.test.mjs` (5). `npm test` 298 / 298.

## 2026-12-29: UI redesign, Phase 5: docs, screenshots, What's new draft (released 2026-12-29)
- **Screenshots** `docs/screenshots/<size>/<screen>.jpg`: 9 screens (niche picker, feed, comments, video window, Watch
  mode, Creator Engine, profile, Help, shared video signed out) at phone 390, Z Fold cover 344, Z Fold open 880, tablet
  820 and desktop 1440, by `npm run screenshots` (`scripts/capture-screenshots.mjs`) with the test account. The
  account's name, username and email are replaced by "Demo Creator" on screen; the script refuses to save a picture that
  still shows them (a first run leaked the name because the account lookup failed on a slow connection: those pictures
  were deleted before any commit and the check was added).
- **Tablets get the app header:** below 1024px the header is compact (logo, settings, bell, avatar, menu) with the
  bottom tab bar; the full navigation starts at 1024px (at 820 the links were cramped and the test badge overlapped).
  `scripts/check-header-panels.mjs` updated: 203 / 203 checks pass.
- **What's new draft** (English + French, not published): `docs/whats-new-redesign-draft.md`.
- Docs: manuals index, project history, stakeholder summary, developer setup, release checklist, screenshots README.

## 2026-12-29: owner review of Phase 4: simpler feed, app-like on phones and tablets
**Owner:** no side panel; one way to change niche; the niche dropdown at the far right above Feed / Watch (not in the
navbar); remove the best-performing / last-30-days switch and every mention of it (a future model will handle periods;
how the feed works stays the same); it should look like an actual app on phones and tablets. Migrations 18, 19 and 20
ran on live (all true).
- Feed: side panel and the extra "Change niche" links removed; the niche switcher sits at the far right of the page,
  directly above Feed / Watch (phones too); the navbar no longer has it. 3 columns from 1280px.
- Period switch removed from the screen, the empty state and the Help Center. The feed keeps its default (each
  creator's best-performing videos first); FR-17 is marked on hold in the tests.
- **App tab bar** (`src/components/layout/AppTabBar.tsx`) below 1024px: Videos, Topics, Creator Engine, Profile, the current
  one highlighted; on the app's pages only (not the landing page, sign-in, legal pages, a public shared video or inside
  the Creator Engine chat). Toasts sit above it.
- Feed page: the server waits at most 2.5 s for the first cards, then the browser loads them (a slow database no longer
  means a blank page).
- `npm test` 292 / 292; build OK; checked at 390, 820 and 1440 px.

## 2026-12-29: UI redesign, Phase 4: layout, speed, devices (released 2026-12-29)
- **Wider screens:** 1 column on phones, 2 from 768px (tablet 820, unfolded Z Fold 880), 2 + a side panel from 1280px
  (your niche, Change niche, this week's topics, Creator Engine, Saved count, progress bar per learning track), 3
  columns from 1536px, page up to 1280px wide. Folding / unfolding adapts live.
- **Data Saver** (settings panel switch, or the phone's own "save data"): lighter thumbnails (about half the pixels,
  quality 35), nothing plays by itself (Watch mode and the video window wait for a tap), next page loaded 600px ahead
  instead of 1500px. `src/lib/data-saver.ts`.
- **Speed:** the feed's first 12 cards per platform are read on the server and arrive with the HTML
  (`src/lib/outliers/server.ts`, shared with `/api/outliers`); the root layout no longer loads the animation library
  on every page (SVG filters split into `HandDrawnFilters.tsx`); the header's twin desktop/phone parts share one request
  each (`src/lib/http/shared-get.ts`); filter chips change at once and the cards follow (`startTransition`).
- **No layout jumps:** the main area is at least one screen tall (the footer jumped while content loaded), and the
  phone niche-switcher row is reserved from the first paint.
- **Readability:** card dates use the darker grey (contrast about 7.6:1, was about 2.5:1); long unbroken words wrap
  in titles, curator notes, descriptions and comments.
- **New checks:** `npm run check:layout` (signs in as the test account, injects stress cards: long titles and names,
  1.9M counts, 6 tags, long links; fails on sideways scroll or anything past the edge at 320, 344, 360, 390, 820, 880,
  1440, 1920 and while folding 344 -> 880 -> 344 -> 880). `npm run check:speed` (mid-range phone on Fast 4G: CPU 4x
  slower, 9 / 1.5 Mbit/s, 150 ms; LCP, CLS, tap response).
- **Results (local server):** layout clean everywhere. Speed before -> after: feed LCP 10.4 s -> 3.5-3.9 s (target
  2.5 s: **still missed**), CLS 0.099 -> 0.009, tap 352 -> 40 ms; shared video LCP 1.1-2.4 s, CLS 0.27 -> 0; landing
  LCP 7.0 -> 1.0-1.3 s, CLS 0.21 -> 0. What holds the feed back: 265 KB of JavaScript on that page and the first
  thumbnail going through the local image optimizer while ~6 small requests load. Lighthouse itself was not run (not
  installed).
- `npm test` 292 / 292; tsc, lint, build OK.

## 2026-12-29: TikTok plays on the page again (owner report)
**Report:** "tiktok videos do not play on our site but are redirected to tiktok itself; before we started editing, it was playing."
- Cause: Phase 3 switched the TikTok player to the oEmbed settings (embed_from=oembed, muted autoplay, extra controls). With them TikTok sent phones to TikTok instead of playing.
- Fix: `src/lib/video/tiktok.ts` builds exactly the original address again (`/player/v1/<id>?music_info=1&description=1&rel=0`), no autoplay, in the video window, Watch mode and the shared page. "Not playing? Open on TikTok" stays. A test keeps the extras from coming back.

## 2026-12-29: UI redesign, Phase 3: linking, sharing, commenting (released 2026-12-29)
**Owner:** make sure TikTok videos play on CreatorLab; proceed with Phase 3.
- **TikTok playback:** the player now uses exactly the address TikTok's official embed code (oEmbed) gives
  (`src/lib/video/tiktok.ts`: embed_from=oembed, controls, progress bar, volume, fullscreen; muted autoplay, sound with
  the speaker button), in the video window, Watch mode and the shared page, plus "Not playing? Open on TikTok".
  Automated test browsers get TikTok's "Watch on the app" screen even for TikTok's own example video, so playback must
  be confirmed on a real phone (owner check).
- **Stable link per video** `/niches/<niche>/v/<id>` (`src/app/(main)/niches/[niche]/v/[id]/page.tsx`): signed in it opens
  the video in the feed (closing returns to the feed, `?video=` removed); signed out the video plays with a sign-up
  prompt (`src/components/feed/PublicVideo.tsx`); after sign-up and setup the person lands on that video. Only this page
  is public (middleware); the feed still needs sign-in. A wrong niche in the address is corrected.
- **Link previews** (Open Graph / Twitter): video title, curator note or description, thumbnail.
- **Share:** phones = the phone's share menu; otherwise a small menu: Share on WhatsApp (wa.me), Copy link, More
  options. Every copy shows a "Link copied" toast. Shared links use the new address.
- **Comments:** the card's comment button opens a bottom sheet (phones) / side panel (desktop). Replies one level deep,
  edit own ("edited"), delete, report, avatars, names and times, an empty state inviting the first comment; refresh
  every 20 s while open and when the tab returns. Abuse limits: 20 comments an hour, 30 edits an hour, 2-500
  characters, no links, invisible / control characters removed, long runs of one character shortened, the same text
  twice on one video within 10 minutes refused. Admin moderation (Comments tab) shows replies too.
- **Migration 20** `20261213000001_comment_replies_edits.sql` (additive): `parent_id`, `edited_at`, reply check (same
  video, one level), `edit_video_comment()`, thread returns both. **Owner action: paste it in the SQL Editor.** Until
  then replies and edits answer "being set up"; everything else works.
- `src/lib/videos/public.ts` reads one video on the server (API + shared page).
- `tests/linking-sharing.test.mjs` (6). `npm test` 292 / 292; tsc, lint, build OK. Checked in Chrome: signed-out link
  plays with the sign-up box; previews carry title, description and thumbnail; signed-in link opens the video window and
  closing returns to `/niches/branding-marketing`; share menu (WhatsApp, Copy link, More options) and toast; comments
  as a 440 px side panel on desktop and a bottom sheet on a phone, Escape closes.

## 2026-12-29: UI redesign, Phase 2: the feed (released 2026-12-29)
**Owner:** "drop the name there" (no niche title twice on phones), restyle the setup screen, update manuals as we go.
- **Video-first cards** `src/components/feed/MediaCard.tsx`: thumbnail (16:9 YouTube, 4:5 TikTok; platform badge with
  the rank, duration, "Watched"), title (2 lines), creator row (initials, name, followers with check date, curated
  mark, favourite heart), short numbers (4.1M views, 21.3K; "Views hidden" never 0), up to 2 tags + "+N", the curator's
  "Why it's here", one action row (Why this worked, Save, Comment with count, Share) and a quiet "Make my own version"
  (the pen flow). Curator / admin Edit and Delete moved to a "..." menu; delete asks in a window. "More from <creator>"
  is a small horizontal row. One column on phones, 2 from 768px, 3 from 1280px. Skeletons have the card's shape.
- **Sticky filters** under the header: YouTube / TikTok (FR-13, with counts), Saved, and one chip per learning track
  that has videos ("Hooks 2/5" = watched / total); Best performing / last 30 (14) days (FR-17); Feed / Watch switch.
  Phones get short labels so the controls fit.
- **Watch mode** `src/components/feed/WatchMode.tsx`: full screen, one video per screen with snap scrolling (arrow
  keys on computers); only the video on screen has a player (official YouTube / TikTok), so one plays at a time and
  it stops off screen; next thumbnail loaded ahead; Data Saver (phone setting) = tap to play; right rail (Save, Comment
  in a sheet, Share, Why this worked, Make my own version), bottom strip (creator, title, track, note); X / Escape /
  Back close it. The mode is remembered on the device.
- **Video window** restyled: Save and Share in the top bar, one row of numbers (no boxes in boxes), "Why it's here",
  "Up next in this track", "Open on TikTok", footer Why this worked + Make my own version.
- **Learning layer (migration 19, `20261212000001_learning_layer_saved_watched.sql`, additive):** `videos.curator_note`
  (max 160) and `videos.track` (hook, storytelling, retention, offers, editing), filled by curators in the video form
  (new fields "Why it's here" and "Learning track"); `saved_videos` and `watched_videos` (owner only) behind
  `/api/library`. Before the migration everything works: notes, tracks and Save simply stay hidden.
  **Owner action: paste migration 19 in the Supabase SQL Editor.**
- No niche title on phones (the header switcher names it). Setup screen restyled (lighter outlines until chosen,
  design-system inputs and button, niche cards like the picker, error colour token).
- Help Center topic "Feed, Watch mode, Saved and tracks" (English + French).
- `tests/feed-redesign.test.mjs` (7); feed tests now read the feed + card files. `npm test` 285 / 285; tsc, lint,
  build OK. Chrome as the test account: 6 cards, video window opens / closes, Watch mode opens with one player, next
  video keeps one player, Escape closes; nothing past the edge at 320, 344, 360, 390, 880, 1440.

## 2026-12-29: UI redesign, Phase 1: niche flow (released 2026-12-29)
**Brief:** pick a niche once, then go straight to content; a niche switcher in the header; no picker page in between.
- **The feed moved to `/niches/<niche>`** (`src/app/(main)/niches/[niche]/page.tsx`, code in
  `src/components/feed/NicheFeed.tsx`, moved from the Creators page with its history). `/creators?niche=..[&video=..]`
  forwards there, so shared and bookmarked links keep working.
- **`/niches`** (server page) goes straight to the user's niche: the one they viewed last (cookie
  `creatorlab_niche`, set with the existing "active niche"), else their first saved niche. The picker shows only
  without a saved niche or with `?change=1` ("Change niche"). Sign-in and the app home already land on `/niches`.
- **Picker** `src/components/niches/NichePicker.tsx`: one screen, a description per niche, built from the design
  system. Tap a niche: saved and opened. Change mode: open, add, or remove (X; one live niche always stays). The old
  4-step wizard (features that do not exist) and the invented "9 TikTok / 9 YouTube creators" count are gone.
- **Header switcher** `src/components/niches/NicheSwitcher.tsx`: a pill with the current niche (next to the logo
  from 768px; its own slim row under the header on phone feed pages). Opens a floating card from the top (same panel
  as the bell: X, outside, Escape, swipe, page change). Choosing a niche opens its feed with a "Now viewing ..." toast;
  other live niches can be added from the list. `GET /api/my-niches` lists the saved niches. Header link "Niches" is
  now "Videos". The tabs on the feed are gone.
- **Deep link to a niche the user has not saved** shows it (no forced redirect) with "Add to my niches".
- **Scroll position per niche** (this browser tab, `sessionStorage`); restored when coming back.
- Group counts no longer show "(0)" while videos are still loading.
- Links across the app point to `/niches/...`. Help topic "Switching niches" rewritten (English + French).
- `tests/niche-flow.test.mjs` (6); FR-8..12 tests updated to the new flow. `npm test` 277 / 277; tsc, lint, build OK.
  Journey checked in Chrome as the test account at 390 and 1440 px: `/niches` and `/` open the feed, an old
  `/creators?niche=tech-news` link opens Tech News with "Add to my niches", the switcher opens and closes with Escape,
  the picker opens a niche with the toast; no sideways scroll at 320, 344, 360, 390, 880, 1440.

## 2026-12-29: UI redesign, Phase 0: design system (released 2026-12-29)
**Brief:** modern, premium, unique redesign in phases (audit first, stop after each phase). Owner decisions
2026-12-29: no dark mode (three bright themes stay); only shared video links open for signed-out visitors; header
panels stay floating cards from the top, content sheets (comments, Why this worked, share) are bottom sheets on phones
and side panels on desktop; a test account in `.env.local` for screenshots.
- **Tokens**, per theme in `src/app/themes.css`: radii (`--r-control`, `--r-card`, `--r-media`; Clay rounder, Signal
  sharper), two neutral shadows, motion (`--dur-1` 140 ms, `--dur-2` 220 ms, `--ease-out`), a `danger` colour.
  Tailwind: type scale `text-caption` 12 to `text-display` 48, `rounded-control/card/media`, `shadow-e1/e2`,
  `duration-1/2`, `ease-out`. `cn()` knows the new type names.
- **Components** `src/components/ds`: Button / IconButton / buttonClass, Card, Badge, Avatar, Input / Textarea / Field,
  Segmented, Chips, Modal, Sheet (bottom sheet with swipe-down on phones, side panel from 768px), Menu (overflow),
  Toast (`useToast`, provider in the root layout), Skeleton, EmptyState. Windows and sheets close with X, tap outside,
  Escape and Back, trap focus and return it. Reduced motion turns animation and transitions off site-wide.
- **Gallery** `/design-system`: a team reference sheet (demo text), opens only on localhost; 404 on the live site, previews and test links.
- **Rules:** `CLAUDE.md` rewritten for the refined system; new `docs/manuals/design-system.md`.
- **Fix:** on phones under 420px the "TEST" badge ran into the settings icon; it is a small yellow dot there.
- Nothing on existing pages changes look yet (they adopt the components in Phases 1-2).
- `tests/design-system.test.mjs` (6). `npm test` 270 / 270; tsc and lint clean; build OK; gallery checked in all three
  themes at 320, 344, 390, 880 and 1440 px (no sideways scroll; the sheet closes with Escape).

## 2026-12-29: comments and sharing on videos (owner: "sharing, commenting should be made easy", keep users on what helps them)
**Owner choices:** comments on creator videos first; **tagged** comments; readable by everyone signed in, posting for
people in the video's niche, reports + curator/admin moderation; share a video so it opens **inside CreatorLab**.
- **Tagged discussion** in the video window ("Discussion"): every comment picks one tag (Hook, Structure, Idea I'll
  try, Question) with a one-line hint; the thread filters by tag (counts per tag); 2-500 characters, text only, links
  refused, so it stays about the video. Only people who saved the video's niche can post (staff always); others read
  and get "Add <niche> to your niches to join this discussion". Authors delete their own (asks first); others report
  (off topic, spam, rude, other; once each); curators and admins Hide / Show again right in the thread.
- **Cards:** next to "Why this worked", a speech bubble with the comment count (opens the window scrolled to the
  discussion) and a Share icon. Counts load in one request for the visible cards (`/api/comments/counts`).
- **Share:** phones open the phone's share menu (WhatsApp, Telegram, SMS...), computers copy the link ("Link copied").
  The link `/creators?niche=<niche>&video=<id>` opens that exact video on CreatorLab, fetched by id
  (`GET /api/videos/<id>`), also for someone who follows other niches (the page keeps `video=` while it moves to
  their own niche) and after sign-in (the existing `redirect=`). Closing the window removes `video=`. Payments on +
  free plan: the video is refused, same rule as the outlier lock.
- **Admin > Comments** tab: Reported (most reported first, with reasons), Hidden, Latest; Hide with an optional
  reason (the author sees it), Show again (clears reports), Delete. Hide / show are in the audit log.
- **Migration 18** `supabase/migrations/20261211000001_video_comments.sql` (additive): `video_comments`,
  `video_comment_reports`, `can_comment_on_video()`, `video_comment_thread()` (author name/photo without opening
  `profiles`), `video_comment_counts()`, `moderate_video_comment()`. **Owner action: paste it in the Supabase SQL
  Editor.** Until then the thread says "Comments are being set up" and sharing already works.
- Activity events `video_shared` (via share_menu / copy_link) and `video_commented`. Privacy page: comments are
  visible to everyone signed in, and can be deleted. Help Center topic "Comments and sharing"; all new labels in French.
- Files: `src/lib/comments/shared.ts`, `src/components/comments/VideoComments.tsx`, `src/components/share/ShareButton.tsx`,
  `src/components/admin/CommentsPanel.tsx`, `src/app/api/videos/[id]/route.ts`, `src/app/api/videos/[id]/comments/route.ts`,
  `src/app/api/comments/[id]/route.ts`, `src/app/api/comments/counts/route.ts`, `src/app/api/admin/comments/route.ts`,
  `VideoModal.tsx`, `creators/page.tsx`, admin page, `track.ts`, `fr.ts`, `articles.ts`, privacy page, manuals.
- `tests/video-comments.test.mjs` (7). `npm test` 263 / 263; tsc clean; lint 0 errors on the changed files; build OK.
  Not yet checked in a browser with real accounts (needs migration 18 on the database).

## 2026-12-05: admin announcements: Publish explains itself, page picker, phone-notification box (owner screenshot)
**Report:** an admin could not publish (the Publish button stayed grey) and the "Also send as a phone notification"
box would not take a click.
- **Publish stayed grey** because the link field held `/why this works` (spaces are not a valid address); the form
  never said why. Now a list under Publish says exactly what is missing (title, description, link without spaces /
  starting with / or https://), and the link is a **page picker** (What's new by default, Creators, Creator Engine,
  Niches, Topic search, Profile, Help Center, or "Another address...").
- **Phone-notification box:** it was disabled because the server has no push keys (see the entry below). Instead
  of a dead grey box the panel now names the missing settings and how to add them; when the server is set up it is
  a normal clickable box and the preview shows the phone text. `GET /api/admin/announcements` returns `pushMissing`
  (names only).
- `tests/announce-panel.test.mjs` (3). `npm test` 255 / 255; lint 0 / 0; build OK.

## 2026-12-05: notifications checked at every end (owner: "make sure the notification feature works well at all ends")
**Found on the live site:** phone notifications were OFF for everyone. The live code had an empty push key
(`NEXT_PUBLIC_VAPID_PUBLIC_KEY` is copied into the code at BUILD time and was not in Vercel's Production build), so
users saw "Phone notifications are not switched on for CreatorLab yet" and admin pushes were silently skipped
(the server read the same frozen key). Bell and What's new kept working.
- **Push keys read at runtime** (`src/lib/push/server.ts`: names built at runtime, `vapidPublicKey()`, `pushSetup()`);
  the browser gets the public key from `GET /api/push`. A key added on Vercel now works after a redeploy, with no
  code change; `VAPID_PUBLIC_KEY` is accepted as a second name.
- **Admin > Overview** also says "Phone notifications: set up" or names the missing variables and the 2 steps.
  **Owner action:** add the missing names to Vercel (Production), Redeploy, check Overview.
- **Bell always in step:** reading a notification anywhere (tap in the list, Mark all read in the bell or the
  profile, What's new, an invitation answer) updates every bell at once (`notifyNotificationsChanged`); the bell also
  refreshes when the tab or the installed iPhone app comes back to the front (`visibilitychange`).
- **Tapping a phone notification** always opens the page: `sw.js` falls back to a new window when an open CreatorLab
  window cannot be moved.
- **Tested end to end (local, real Chrome):** subscribe through FCM with the project keys, send with the server's
  web-push, `sw.js` shows "New in CreatorLab: ..." with the What's new link. `tests/notifications-delivery.test.mjs`
  (3). `npm test` 251 / 251; lint 0 / 0; build OK; `npm run check:panels` 203 / 203 (bell badge, Mark all read).

## 2026-12-05: owner screenshots removed from GitHub (personal data)
- `Check_screenshot/` (25 phone/desktop screenshots with account emails, names and a phone number typed in a chat)
  had been committed from 2026-12-02 (`afcbc09`) and was in the public repository. Owner: "remove all 25 of them".
- Removed from the repository and from the whole history of `main` (`git filter-branch` from `afcbc09`), force-pushed
  (`00af4fa` -> `e35c0e0`); code unchanged (diff empty). `.gitignore` now ignores `Check_screenshot/`; the files stay
  on the owner's PC. Commit ids from 2026-12-02 onward changed.
- **Still to do (owner):** old commits stay reachable on GitHub by their exact id until GitHub purges them. Ask GitHub
  Support ("remove sensitive data / cached views", repository clovertreaves237/creatorLab, folder `Check_screenshot/`).
  Never push the local backup branches (`backup/before-screenshot-removal`, `backup/before-attribution-rewrite`).

## 2026-12-05 (evening): "Why this worked" and pen-icon drafts finish again, niche-anchored search, server key status
**Owner report:** "Why this worked: the video could not be analyzed"; pen-icon draft "could not complete" (Try again);
the Creator Engine search icon "should pull areas to a particular niche and not random"; "make option two (the server
key) work".
- **Cause (reproduced locally with the live AI settings):** the default "Why this worked" model `gemini-flash-latest`
  stopped answering (no reply in 45 s even to a one-line question) while `gemini-3.5-flash-lite` and
  `gemini-flash-lite-latest` answer in 1-5 s and can watch YouTube videos (both channel-blocked videos too).
  `callGemini` gave the first model the whole time budget, so the video pass timed out (40 s) and the metadata pass
  had ~13 s left on the same hung model.
- **Fix (`src/lib/analysis/insight-core.ts`):** each model gets at most its share of the time (14 s video, 10 s
  metadata, 12 s default); a timeout or a model-specific 400 moves to the next model; one video pass that always
  leaves 14 s for the metadata pass; the metadata pass tries the fast text models first. Measured: the hour-long
  Hormozi video 19.8 s (from the video), "13 Years..." 17.6 s; pen-icon draft end to end 24.4 s (Gemini busy: metadata
  analysis + draft). **Admin tip:** set the "Why this worked" model to `gemini-3.5-flash-lite` in Admin > AI model &
  key to skip the 14 s wait on the hung model.
- **Search (`src/lib/search/niche-query.ts`, new, used by `src/lib/search/engine.ts`):** request words removed
  ("write a 60 second script on..."), the niche anchor always in the query (YouTube "a|b"), results kept only when
  they mention the niche or the topic, repeated titles once. Checked live against YouTube: 15 / 15 on-topic for
  "how I grow on TikTok" in Content Creation. Also applies to the /search page and the "Topics" button.
- **Server key (option two):** only the owner can change Vercel variables, so the admin portal now shows the state:
  Admin > Overview starts with "Server database key: working" or "not set / rejected" plus the 3 steps to fix it
  (`src/app/api/admin/health/route.ts`, `src/components/admin/ServiceKeyStatus.tsx`; the key is never shown).
- Manuals: README, system overview, incident playbook (video, analysis, search rows), deployment runbook (key check
  routine), release checklist, project history (2026-12-05 rows, open items), stakeholder summary (released),
  developer setup; shared User, Admin and Curator manuals (videos, ways back, YouTube-only notice, search in niche,
  AI model tip, server key steps, picking embeddable videos).
- `tests/search-ai-health.test.mjs` (3). `npm test` 247 / 247; lint 0 / 0; build OK.

## 2026-12-05 (afternoon): videos play on CreatorLab, every way out of a video, "Why this worked" and the pen icon fixed
**Owner report (live site, phone):** videos should play inside CreatorLab; once a video is open there is no way out to
pick another; "Watch on page" showed YouTube's "Video unavailable"; "Why this worked" and the pen icon said
"This video is not in CreatorLab."
- **"Not in CreatorLab" (Why this worked, pen icon draft):** the lookup used the service client and treated ANY error
  as "not found". A wrong or rejected `SUPABASE_SERVICE_ROLE_KEY` returns "Invalid API key" (checked), so every
  lookup failed on the live site. `src/lib/analysis/insight-server.ts` now falls back to the user's own access, which
  the database rules allow (same as the outlier feed). **Owner action:** check `SUPABASE_SERVICE_ROLE_KEY` in Vercel
  (Supabase -> Project Settings -> API keys -> service_role / secret); until it is right, "Why this worked" works but
  is not cached (generated each time).
- **Playing on CreatorLab:** new `src/components/creators/YouTubePlayer.tsx` (YouTube IFrame API, privacy player
  youtube-nocookie, inline on iPhones) in the video window and the card's "Watch on page". Checked against every
  stored YouTube video: 28 / 30 play on CreatorLab. 2 channels switch off playback on other websites
  (`VBoRLJimVzc` Hormozi "If I Wanted to Become a Millionaire In 2024", `KhFlD54nQrY` "13 Years Of Brutally Honest
  Business Advice"); that cannot be bypassed, so instead of YouTube's grey box (whose link took people off the site)
  CreatorLab explains it and offers "Open on YouTube (new tab)" while CreatorLab stays open. Curators may want to
  swap those two videos for ones that play on the site.
- **Ways out of a video:** the window's X was pushed off phone screens by the long title; it is now always visible
  (44x44, "Close video"). Tap outside, Escape and the phone's Back button also close the video and the "Why this
  worked" window (`src/components/ui/useDismiss.ts`; stacked windows close one at a time). Page behind does not scroll.
- **Buttons checked on each video card:** thumbnail (opens the window), Watch on page / Hide player (now translated),
  Close player, Why this worked, Topics, pen icon, More from (pick another video), TikTok Visit (opens TikTok, labelled),
  creator profile link, curator edit/delete. Fixed: the window's "Draft a script from this video" now opens the same
  draft as the pen icon (`?fromVideo=`), not a plain topic. The pen icon's error text is translated.
- Help Center ("Finding outlier videos"): how to go back to the list, and the YouTube-only case (EN/FR).
- `tests/video-window.test.mjs` (5). `npm test` 243 / 243; lint 0 / 0; build OK; `npm run check:panels` 203 / 203.
  Not browser-tested signed in (no test account): the video window on the Creators page needs a real sign-in.

## Released to the live site, 2026-12-05 (owner: "commit and deploy now")
- `main` pushed to GitHub at `79fb429` (55 commits: Phases 1-6, everything under "Ongoing development" below, and the
  header panel fix); Vercel deployed it to https://creator-lab-beta.vercel.app. Before the push the owner confirmed
  the Vercel variables (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` for Production,
  `NEXT_PUBLIC_APP_URL` = the live address, `PAYMENTS_ENABLED` off). All 17 migrations were already applied on live.
- Smoke test on the live site: `/`, `/help`, `/whats-new`, `/signin` 200; `/billing` redirects (payments paused, no
  Subscribe/payment text on the landing page); `/api/faqs` answers from the database; French (`creatorlab-lang=fr`)
  serves `<html lang="fr">`; `npm run check:panels` against the live site 203 / 203.
- Still to do by hand on the live site (needs a real account): sign in, Creators in each live niche, one "Why this
  worked", one script (runbook "Deploy" step 3), and turning on phone notifications once.
- Rollback if needed: Vercel -> Deployments -> previous deployment -> "Promote to Production".

## Ongoing development after Phase 6 (not released; owner: keep developing, no push)

### 2026-12-03: header panels close in every expected way (urgent, user report; branch `fix/header-panels`)
**Report:** a user could open the bell (notifications) and the colour palette, but the only way to close them was
tapping the same icon again.
**Audit:** bell: no X, no Escape, outside-close used `mousedown` (iPhones do not send it for taps on plain page
areas), stayed open on page change. Colour palette: no X, same `mousedown` problem (Escape worked). Phone menu
(hamburger): no Escape, no outside tap, stayed open on page change (its icon turned into an X). Account menu
(desktop): no X, no Escape. No filters icon in the header.
**Fix:** one shared panel, `src/components/layout/HeaderSheet.tsx`, used by all four:
- X button in the panel header (44x44, labelled: "Close notifications", "Close colour palette", "Close menu",
  "Close account menu"; French added).
- Tap or click outside closes (phones: tinted backdrop; tablets/desktops: page-wide pointer listener, so the page
  stays usable). Escape closes. Phones: bottom sheet with a grab bar, swipe down closes (a short drag snaps back).
- Page change closes. Only one header panel open at a time; tapping another header icon switches in one tap.
- Focus moves to the X on open, stays inside (Tab / Shift+Tab), returns to the icon on close. `role="dialog"`,
  `aria-labelledby`, `aria-modal` on phones, `aria-expanded` / `aria-controls` / `aria-haspopup` on the icons.
- Phones: page behind locked while open, previous scroll settings restored on close (no stuck scroll, also on the
  Creator Engine page, which locks its own scroll).
- Short slide/fade animation (`globals.css`, `sk-sheet-*`, `sk-pop-*`); instant with reduced motion.
- Safe areas: the sheet pads for the home bar and side insets; at most 85% of the screen tall, so the X is never
  under the notch or the browser's bottom bar.
- Unchanged: what the panels contain, the bell badge count, read/unread and "Mark all read".
**Tested:** `npm run check:panels` (new, `scripts/check-header-panels.mjs`, Playwright, signed-in state simulated
with a demo user and demo notifications, nothing touches the database): 189 / 189 checks at 390x844, 360x800,
820x1180 and 1440x900, touch and keyboard, plus reduced motion and signed-out pages. `tests/header-panels.test.mjs`
(6). `npm test` 237 / 237; lint 0 / 0; build OK. Playwright added as a dev dependency.
**Follow-up from the owner's screenshots (2026-12-05):**
- iPhone (Safari's floating bottom bar): the end of the bell sheet ("See all notifications") sat behind the browser
  bar. The site has no `viewport-fit=cover`, so the safe-area padding is 0 there; the sheet now sits on top of the
  visible area (`bottom: max(0px, calc(100% - 100dvh))`), like the Creator Engine message box.
- Desktop: the bell panel ran almost to the bottom of the window and "See all notifications" scrolled out of view.
  Panels are now at most 36rem tall, "See all notifications" is a footer that never scrolls away, and panels use a
  thin scrollbar (the page's thick one cut into the unread rows).
- `npm run check:panels` 189 / 189; `npm test` 237 / 237; lint 0 / 0; build OK.
**Owner request (2026-12-05, phone screenshots, "users are complaining"): panels at the top, not full width.**
- Every header panel (bell, colour palette, phone menu, account menu), on every screen size, is now a floating card
  that drops down from the top, just under its icon: rounded, 2px ink outline, soft shadow, at most 22rem wide and
  16px from the screen edges on phones, so the page stays visible around it. No more bottom sheet.
- Ends above the visible bottom of the screen (100dvh), so Safari's floating bar never covers it; long content
  scrolls inside, "See all notifications" stays fixed at the bottom of the bell card.
- Phones: a light tint over the page below the header (the header stays usable); tap outside, the X, Escape, page
  change, or a swipe UP on the title bar closes it. The hamburger icon stays a menu icon (the card has its own X).
- Opening: a short drop-and-fade from the icon's corner; instant with reduced motion.
- `npm run check:panels` 203 / 203 (new: drops from the top, narrower than the screen, ends on screen; `SHOTS_DIR`
  saves a picture of each open panel); `npm test` 237 / 237; lint 0 / 0; build OK.

### 2026-12-03: AI address and models managed in the admin portal (owner request: "we may want to change the model or update the api link")
**Database:** `supabase/migrations/20261210000001_ai_settings.sql` (migration 17) applied on live 2026-12-03 (CHECK `true`; `ai_settings()` answers, no values stored yet = defaults).
Until then everything keeps using today's address and models.
- **Admin portal > AI model & key** (the former "Gemini API & Quotas" tab) now starts with **AI address and
  models**: the API address, the main model (chat, scripts, sounds, topic search), the backup model (used when the
  main one is busy or fails) and the "Why this worked" model (must read YouTube videos). **Test connection** tries
  each model live and lists the models the address offers (pick from the list while typing). **Test and save**
  saves only if every new value answered; the whole site switches within a minute. **Reset to defaults**.
- **Security:** the address decides where the server sends its secret API key, so only the **super admin** can test
  or change it: checked in the API and enforced by a database trigger (`guard_ai_base_url`). It must be https on a
  real domain (no IP, localhost, password or query string). The key itself stays a server secret (GEMINI_API_KEY);
  only a masked hint is shown, and provider errors are shown with the key blanked out. Every change is audited
  (`ai_settings_changed`, `ai_settings_reset`).
- **Limits (said in the panel):** the address must speak the Gemini API (generateContent). Moving to a different kind
  of provider (for example OpenAI) needs a code change; a provider that needs a different key needs GEMINI_API_KEY
  changed in the hosting settings first.
- **Code:** `src/lib/ai/settings.ts` (defaults, validation, URL builder; no server imports), `src/lib/ai/config.ts`
  (reads `ai_settings()` with a plain anon client, 60 s cache), `src/app/api/admin/ai/route.ts`,
  `src/components/admin/AiModelPanel.tsx`. Every AI call now uses the settings: `src/lib/chat/llm.ts`,
  `src/lib/scripts/gemini.ts`, `src/lib/sound/compose.ts`, `src/lib/search/engine.ts`, "Why this worked"
  (`insight-server.ts` passes them to `insight-core.ts`, which stays import-free), the pen-icon draft
  (`src/app/api/video-draft`), and the key test in `src/app/api/admin/gemini`. (Only the unused old analysis engine
  `src/lib/analysis/engine.ts` still names a model; nothing calls it.)
- `tests/ai-settings.test.mjs` (5). `npm test` 230 / 230; lint 0 / 0.

### 2026-12-03: managed FAQ (owner request: "the landing page displays what's true about this site")
**Database:** `supabase/migrations/20261209000001_faqs.sql` (migration 16) applied on live 2026-12-03 (CHECK row both `true`); the site now reads the FAQ from the database.
- **What it is:** the frequently asked questions on the landing page and in the Help Center now come from the
  database and are managed by admins in a new **Admin portal > FAQ** tab: add, edit (English required, French
  optional in pairs), choose where it shows (landing, Help Center or both), reorder, hide/show, delete, and
  **"Still true"** to record that an answer was checked. Saving an edit also records the check. Answers not checked
  for 90 days are flagged ("Needs a check" filter). Every change is in the audit log (database trigger).
- **Visitors** see the published answers in their language; the landing page shows "Answers checked by the
  CreatorLab team on <date>" and links to the Help Center. Signed-out visitors can read them (public API, cached
  60 s).
- **Starting answers (15), checked against the current facts:** who it is for, free (with the 20 scripts/day limit),
  no social accounts, script length 15 s to 30 min (new), where "Why this worked" comes from (YouTube from the
  video, TikTok limited), privacy, French (new), why register, edit/copy, and the 7 Help Center answers (the French
  answer now mentions the EN / FR switch).
- **Safe by design:** until the migration is applied, or if the database cannot be read, the pages show the
  built-in copy of the same answers (`src/lib/faq/shared.ts`; a test keeps it identical to the seed). Re-running the
  migration never overwrites an admin's edit.
- **Files:** new `supabase/migrations/20261209000001_faqs.sql`, `src/lib/faq/shared.ts`, `src/app/api/faqs/route.ts`
  (public), `src/app/api/admin/faqs/route.ts`, `src/components/faq/useFaqs.ts`, `src/components/admin/FaqPanel.tsx`,
  `tests/faq.test.mjs` (6). Changed: `src/app/page.tsx` (hard-coded FAQ removed), `src/components/help/HelpCenter.tsx`,
  `src/lib/help/articles.ts` (`HELP_FAQS` now derived from the built-in copy), `src/app/(hidden)/admin/page.tsx`,
  `src/components/admin/FeedbackPanel.tsx` (FAQ titles in "least helpful topics").
- `npm test` 224 / 224; lint 0 / 0.

### 2026-12-03: English / French language switch (owner request: "make this site respond to language change")
- **How it works:** `EN / FR` in the header (phones: menu > Language) switches the whole site at once. The choice is a
  cookie (`creatorlab-lang`, one year) read on the server, so pages arrive in the right language with no flash;
  `<html lang>` follows. First visit with no cookie: the phone/browser language decides (French phone -> French).
- **Code:** `src/lib/i18n/config.ts` (languages, Accept-Language), `translate.ts` (`translate`, `plural`,
  `translateText` for database text), `fr.ts` (about 930 French entries keyed by the English sentence, plus patterns
  such as "New creators in {niche}"), `server.ts` (`getLang` / `getT` for server components),
  `src/components/i18n/LanguageProvider.tsx` (`useLanguage()` -> `t`, `tx`, `plural`, `lang`, `setLang`).
  English stays the source text in the code; a sentence with no French entry shows in English (never an error).
- **Translated:** header, menus, footer, theme and colour settings, notifications (system notifications too; admin
  announcements stay as written), feedback window, first-time tour, What's new and phone notifications, sign in /
  sign up / verify email, landing page, Niches, Creators, video player and "Why this worked" window, onboarding,
  topic search, Creator Engine (every label, starter prompts, progress, errors, sound offer), Profile (all tabs and
  cards), Help Center with every help article and FAQ, Become a curator, error / not-found / loading screens.
- **AI replies follow the language:** the Creator Engine is told the site language (reply and write scripts in it,
  unless the user writes in another language or asks for one); fixed clarifying questions are saved translated.
- **Not translated (on purpose, for now):** the admin and curator portals (staff only); Privacy Policy and Terms
  (a French notice explains that the legal text is English until a reviewed translation exists); paused payment
  screens; the TEST badge; "Why this worked" analysis text, which Gemini writes once per video and is cached
  (one language per video; a per-language cache is a possible follow-up).
- **Copy corrected while translating** (CLAUDE.md "real facts only"): the landing page, sign-up prompt, profile
  and video player still said scripts are "120 seconds" (they are 15 s to 30 min); the landing privacy note said
  notes are never stored (chats are stored, privately, deletable); the FAQ said "Why this worked" does not watch
  the video (YouTube videos are analysed from the video itself).
- **Checked:** server renders French with the cookie or a French phone, English otherwise, and the cookie wins over
  the phone; tapping the switch changes the page at once and survives a reload (headless Chrome); every public page
  at 360 px in French x 3 themes: no sideways scroll, no page errors.
- **Tests:** `tests/i18n.test.mjs` (7) including "every sentence passed to t() has a French translation" and "every
  French entry keeps the same {placeholders}", so new screens cannot ship half-translated. Existing tests updated to
  accept translated labels. `npm test` 217 / 217; lint 0 / 0.

### 2026-12-03: thumbs shown again in reopened chats; code checks fully clean
- **Thumbs up/down are shown again** when a chat is reopened: `GET /api/chats/:id` adds each script's saved rating
  (`script_feedback`) to the message, and the buttons start from it (`ScriptMessage.tsx`). Nothing changes when the
  table is missing or nothing was rated.
- **Account Settings** (menu, privacy policy, terms) now opens Profile > **Settings** directly (it used to land on
  the profile overview); `/account` is a server redirect instead of a page that only redirected.
- **Lint: 0 errors, 0 warnings.** Removed dead code: the admin page's old audit-log loader (the Audit tab uses
  `AuditLogTable`), the curator page's old remove handlers (removing/restoring is in `CreatorList`), the profile's
  unused copy handler, unused routers and variables. Intentional cases are marked with a reason (hooks that load
  once; plain `<img>` for YouTube/TikTok/Supabase pictures, rule off in `eslint.config.mjs`).
- `npm test` 210 / 210.

### 2026-12-03: stale error messages in the admin portal
- Admin > Curator Activity: after one failed load, the red error stayed even when a later reload worked. Now cleared
  on every reload.
- Admin > Users > a user's details (refreshes every 10 s): one network blip left a permanent error message although
  the data kept updating. Now cleared when a refresh works.
- Reviewed the React hook hints: the others are intentional (load once on open; search runs on submit; Curator
  Activity reloads on its button). Lint: 0 errors, 41 warnings.

### 2026-12-03: unused imports removed
- 57 unused imports removed in 21 files (from ESLint's report; no behaviour change). Lint: 0 errors, 43 warnings
  left (28 unused variables or arguments, 10 React hook dependency hints, 4 plain `<img>` for user photos). Those
  need a case-by-case look and are next. `npm test` 210 / 210.

### 2026-12-03: catch-up migration, code checks, phone-width sweep
- **Migration 15** `supabase/migrations/20261208000001_catch_up_atomic_limit_analysis_cache.sql` (applied on live 2026-12-03, CHECK all true):
  the function part of the never-applied migration 7 (atomic daily script limit: `reserve_script_slot`,
  `release_script_slot`, index, `payments.checkout_url`) and all of migration 9 (`video_analyses` cache). Deliberately
  leaves out migration 7's removal of public video/creator reads (the outlier feed needs them while
  `SUPABASE_SERVICE_ROLE_KEY` is unset). The cache only fills once the service key is set; until then nothing changes.
  The app already calls these functions and does not double-record requests (`recordRequestIfNeeded`).
- **ESLint configured** (`eslint.config.mjs`, Next.js core-web-vitals + TypeScript rules; `npm run lint` = `eslint .`,
  since `next lint` is deprecated). 0 errors; about 100 warnings left (mostly unused imports, hook dependency hints),
  to clean up gradually. Fixed: an expression-statement in the creators card (`mainVideo && ...` -> `if`); the
  plain `<a>` in `global-error.tsx` is intentional (the router may be what failed) and marked.
- **Phone-width sweep** (headless Chrome at 360 px, every public page x 3 themes, custom accent): no sideways scroll,
  no page errors, accent applied in all themes. Fixed: the "?" of "How can we help?" (Studio Clay) and of the Creator
  Engine greeting could wrap onto its own line. Signed-in pages still need a manual phone check (no test account
  in the automated run).

### 2026-12-03: the 6 old failing tests fixed
- They described the first "Why this worked" design (the browser sent title, description and stats; a fixed
  "Interpretation based on public data..." note). Since `5e9116d` the feature works differently and better:
  only the video id comes from the browser, every fact is loaded on the server, YouTube videos are read by their
  public URL (nothing uploaded), TikTok/unavailable videos get a metadata-only analysis labeled "Limited analysis",
  and the note says what the analysis is actually based on.
- Rewritten tests check the current behaviour, partly by running it: `normalizeInsight` refuses incomplete answers,
  keeps exactly 3 suggestions and at most 5 reasons, and a metadata-only analysis can never claim transcript
  evidence, a hook, a call to action or a structure (`tests/fr38-fr55-features.test.mjs` tests 2-4,
  `tests/security.test.mjs` A01.1: the only input is the video id, capped at 64 characters).
- SRS impact (requirement wording changed, not the code): FR-40 inputs = video id only (facts from CreatorLab's data);
  FR-42 fixed sentence -> honest evidence note; FR-43 "no media sent" -> no file/audio/transcript uploaded, YouTube read
  by public URL.
- `npm test`: **210 / 210 pass**.
- Checked the "Load failed" screenshot (`Check_screenshot/image copy 18.png`): it is from a build before `1be9daa`;
  since then that raw iPhone message is never shown (the saved reply is picked up, or a clear "connection dropped" message).
- Screenshots `image copy 14-17, 19`: the Home Screen icon was added from the live site (old code: Subscribe button,
  no TEST label, no accent palette), not from the test link.

---

## Phase 6: update notifications + accent colour palette - APPROVED

**Approved by the owner 2026-12-03** after testing on desktop (announcements, phone-notification switch, accent colours).
Follow-up: the iPhone "Add to Home Screen" hint now shows numbered steps with the Share and Add icons.

**Database:** `supabase/migrations/20261207000001_announcements_push.sql` applied on live 2026-12-03 (CHECK row all `true`).
**Environment:** `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` are set in `.env.local`
(generated 2026-12-02, never printed, not in git); they must also be added on Vercel before release.

### What users get
- **Bell notification for every announcement** the team publishes ("New: <title>", short description, link to the
  feature). Read/unread is tracked per user (`notifications.read_at`).
- **What's new page** (`/whats-new`; account menu, phone menu, footer, Help): every announcement, newest first, unread
  ones marked; opening the page marks them read; "Try it" opens the feature.
- **Phone notifications (optional, per device):** switch in What's new and Profile > Settings. Android/desktop
  browsers: one tap. iPhone/iPad: only after "Add to Home Screen" (iOS 16.4+), explained in place. Only for
  announcements, never anything else.
- **Accent colour palette** (settings icon at the top, under the theme): 10 colours (Blue, Ocean, Teal, Emerald,
  Olive, Amber, Terracotta, Crimson, Rose, Graphite; all ≥ 4.99:1 contrast on white, no purple per the design rules),
  "Theme" (the theme's own colour) and **+** for any custom colour; a custom colour that would be hard to read is
  darkened automatically and the user is told. Applied before the page paints (no flash), saved on the device and,
  signed in, on the account (`profiles.ui_accent`). Themes still decide everything else.

### Admin
- **Announcements tab** (replaces the old free-form broadcast form): title (3-100), short description (3-300), link
  (a CreatorLab page or https), audience (everyone, curators, admins, followers of a niche), "also send as a phone
  notification" (only when VAPID keys are configured), a preview of how it looks under the bell, and a confirm step
  ("This cannot be unsent"). History shows reach, read count and read %, and push sent/failed.
- **Never automatic:** nothing is published on a GitHub push or a deploy (a test checks there is no cron, workflow or
  GitHub webhook doing it). Every publish is in the audit log.

### Files
- New: `supabase/migrations/20261207000001_announcements_push.sql` (`announcements`, `push_subscriptions`,
  `publish_announcement`, `announcement_stats`, `announcement_push_targets`, `record_push_result`,
  `profiles.ui_accent`), `src/app/api/admin/announcements/route.ts`, `src/app/api/announcements/route.ts`,
  `src/app/api/push/route.ts`, `src/lib/push/server.ts`, `public/sw.js`, `src/components/admin/AnnouncementsPanel.tsx`,
  `src/components/notifications/WhatsNew.tsx`, `src/components/notifications/PushToggle.tsx`,
  `src/app/(main)/whats-new/page.tsx`, `src/lib/theme/accent.ts`, `tests/announcements-accent.test.mjs` (8 tests).
- Changed: `src/components/layout/ThemeSettings.tsx` (accent palette), `src/lib/theme/themes.ts` (boot script),
  `src/app/api/preferences/route.ts` (accent), `src/components/layout/Header.tsx` and `Footer.tsx` (What's new),
  `src/app/(hidden)/admin/page.tsx` (Announcements tab), `src/app/(main)/profile/page.tsx` (push switch),
  `src/lib/help/articles.ts` (two topics), `.env.example` (VAPID names, empty), `package.json` (`web-push` 3.6.7,
  `@types/web-push`).

### Tested
- `npx tsc --noEmit`, `npm run build` pass; `npm test` 204 / 210 (the same 6 old failures). `/whats-new` and
  `/sw.js` load; new APIs return 401 signed out; the private VAPID key is in no browser file.
- `npm audit`: 3 findings existed before this phase (`cross-spawn` critical, `postcss` inside Next high, 1 moderate);
  not from `web-push`. Not changed (fixing postcss needs a Next.js upgrade; decide separately).
- Not tested yet: publishing to real users, push on a real phone (after the migration).

---

## Phase 5: Help Center, first-time tour and feedback - APPROVED 2026-12-02

**One database step:** apply `supabase/migrations/20261206000001_help_feedback.sql` (CHECK row all `true`). Until
then the Help Center works fully, but the tour is not shown and feedback says "being set up".

**Applied 2026-12-02 by the owner:** `20261206000001_help_feedback.sql` (all three CHECK values `true`; `feedback`
table verified from the app).

**Documentation update (commit `f138444`), at the owner's request (new developers, system analysts, stakeholders):**
- `docs/manuals/README.md` rewritten as a map: current state at a glance, what to read per role, all documents, rules
  for keeping docs true.
- New: `project-history.md` (timeline from the hackathon to now, decisions, SRS changes, open items),
  `system-overview.md` (architecture, feature inventory with state, roles matrix, data flows, settings, services),
  `analyst-guide.md` (where each number lives, definitions, read-only SQL, caveats, requirement status, report
  template), `stakeholder-summary.md` (plain-language status, decisions, risks, what is needed).
- `database-reference.md`: "On the live database" column, checked 2026-12-02. Found: migration 9
  (`video_analyses` cache) is NOT applied (analyses are generated fresh each time; safe to apply), migration 7 is
  NOT applied (see Open items).
- Root `README.md` rewritten (was the hackathon README: Tavily, 120 s scripts); `developer-setup.md` gained "How work
  is done here" and the new folders.

### What users get
- **Help Center** at `/help` (main menu "Help", footer "Help Center"; open to everyone, personalized when signed in):
  what CreatorLab is, how to start in 5 steps (pick niche, watch videos, Why this worked, pen icon, write a script),
  switching niches, outlier videos, the pen icon, the Creator Engine, script length, chats and the 40-message limit,
  the daily script limit, profile and personalization, privacy, sending feedback, 8 FAQs, and a search box. No
  payment, locked content or unlocking is mentioned (a test checks this). Content lives in `src/lib/help/articles.ts`.
- **Where to start for you:** 2 to 3 suggestions from the user's goals and first niche.
- **First-time tour:** 5 short cards (welcome, outliers, Why this worked + pen icon, Creator Engine, profile + help),
  shown once per account after setup on the main pages, skippable, replayable from Help ("Take the tour").
- **Feedback** (modern patterns):
  - "Send feedback" in the desktop account menu, the phone menu and the Help Center: kind (something is broken /
    idea / question / something I like), optional 1-5 rating, message; the page and phone/desktop are attached.
  - "Was this helpful?" on every help topic and FAQ (a no offers "Ask us what was missing").
  - "What went wrong?" quick choices after a thumbs-down on a script (too long, too short, wrong tone, ...).
  - "Your feedback" on the Help page shows what you sent and the team's replies; replies also arrive under the bell.
- **Admin portal -> Feedback tab:** counts by status, average rating, thumbs-down reasons, help-topic votes (least
  helpful first), filter by status and kind, reply (goes to the user's bell) and set status; every action is audited.

### Files
- New: `supabase/migrations/20261206000001_help_feedback.sql` (`profiles.tour_completed_at`, `feedback`,
  `respond_feedback`), `src/app/(main)/help/page.tsx`, `src/components/help/HelpCenter.tsx`,
  `src/components/help/FirstRunTour.tsx`, `src/lib/help/articles.ts`, `src/components/feedback/FeedbackDialog.tsx`,
  `src/app/api/feedback/route.ts`, `src/app/api/tour/route.ts`, `src/app/api/admin/feedback/route.ts`,
  `src/components/admin/FeedbackPanel.tsx`, `tests/help-feedback.test.mjs` (8 tests).
- Changed: `src/app/layout.tsx` (feedback window + tour on every page), `src/components/layout/Header.tsx` (Help link,
  Send feedback, tighter desktop nav), `src/components/layout/Footer.tsx`, `src/components/engine/ScriptMessage.tsx`
  (What went wrong?), `src/app/(hidden)/admin/page.tsx` (Feedback tab).

### Tested
- `npx tsc --noEmit`, `npm run build` pass; `npm test` 194 / 200 (the same 6 old failures). `/help` loads signed out;
  feedback, tour and admin feedback routes return 401 signed out.
- Not tested yet: the tour and feedback on a phone and the admin reply reaching the bell (after the migration).

---

## Phase 4: saved scripts and learning from usage - APPROVED 2026-12-02 (owner ran test 2: anonymized, approved, withdrawn)

**One database step:** apply `supabase/migrations/20261205000001_learning_loop.sql` (CHECK row: the first four
`true`; `weekly_job` is `true` only if Supabase allows the pg_cron extension, otherwise use "Collect now").

**Applied 2026-12-02 by the owner:** `20261205000001_learning_loop.sql` (all five CHECK values `true`, including the
weekly pg_cron job). Anonymizer verified on the live database: "I am Clovert Reaves... +237 6 70 12 34 56 or 670123456,
clovert.r@gmail.com... [0:00 - 0:03]... 5000 XAF" -> "[NAME] [NAME]... [PHONE] or [PHONE], [EMAIL]... [0:00 - 0:03]... 5000 XAF".

**Phone overlap fixes (commit `3cb8cf6`):** the notifications panel ran off the left edge on phones (pinned to the bell,
which is not at the screen edge) and is now pinned to the screen like the theme panel; the TEST label shows only "TEST"
on phones (code version on wider screens / hover) so it no longer wraps; the top bar spacing is tighter so it fits
360-point screens (the small photo hides below 370 points; it stays in the menu). Cross-checked every positioned panel: the desktop account menu, chat options menu, length picker and landing mockups stay on screen.

**Fixes from the owner's phone test (commit `1be9daa`):**
- "Load failed" in the chat: the phone's connection closed while a script was being written (tunnel log: "stream canceled
  by remote"; mobile data or app switch). The server used to stop when the connection closed. Now it finishes and saves
  the reply regardless (only a 290 s hard limit stops it), and the phone shows "Connection dropped. Getting your saved
  reply" and fetches it from the chat. Side effect: Stop now only stops the display; the full reply is saved and shows
  when the chat is reopened.
- The top bar was 95% opaque, so page text showed through when scrolling: now fully opaque.
- Outdated "notes are never stored" wording on Profile > Settings and in the sign-up data notice now matches the
  privacy policy (chats are stored for the user, deletable, optional improvement). `tests/fr1-auth.test.mjs` updated.
- Noticed in the server log (not changed): migration `20261130000001` (atomic script limit) was never applied to the live
  database, so the daily limit uses the non-atomic check. Do not apply it as is: it also removes the public read on
  videos, which the outlier feed needs while `SUPABASE_SERVICE_ROLE_KEY` is not set. To fix later in its own step.

### How "learning" works (nothing retrains a model)
- **a) Immediate (every script request):** the Creator Engine adds the user's profile (Phase 3), their own recent
  script topics in that niche (build on them, do not repeat), and up to 2 **approved** examples from the curated
  library for that niche, closest in length, as style references ("never copy their sentences").
- **b) Ongoing (weekly, Mondays 03:00 UTC, or "Collect now"):** scripts from users who **opted in** and that they
  marked **thumbs up or copied** (never thumbs down) are copied, **anonymized**, into a review queue. An admin reads
  each one and approves, edits, rejects or deletes it. Only approved ones reach prompts. The queue and library
  download as **JSONL** for offline review.

### Privacy and consent
- "Help improve CreatorLab" on Profile > Settings, **off by default**, explained in plain words; Privacy Policy has a
  new section ("Helping improve CreatorLab").
- Anonymizing happens in the database before anything enters the queue: the user's first/last/display/user name ->
  `[NAME]`, emails -> `[EMAIL]`, phone numbers -> `[PHONE]` (script, title and request). Limits: other people's names
  mentioned in a script are not detected; long digit runs (e.g. prices like 5 000 000) may be marked `[PHONE]`. The
  admin review is the final check.
- The author is never readable through the API (column-level grants); admins see content and signals only.
- Turning the setting off, deleting the script, or requesting account deletion removes the user's examples at once,
  including approved ones (database trigger + cascades).
- Users already view and delete their own scripts (Profile > Script History) and chats (Creator Engine sidebar).

### Files
- New: `supabase/migrations/20261205000001_learning_loop.sql` (`profiles.improvement_opt_in`, `script_feedback`,
  `curated_examples`, `anonymize_text`, `collect_improvement_candidates`, `review_curated_example`,
  `learning_overview`, withdrawal trigger, weekly pg_cron job), `src/app/api/consent/route.ts`,
  `src/app/api/scripts/feedback/route.ts`, `src/app/api/admin/learning/route.ts` (+ `export/route.ts`),
  `src/lib/chat/examples.ts`, `src/components/profile/ConsentCard.tsx`, `src/components/admin/LearningPanel.tsx`,
  `tests/learning-loop.test.mjs` (9 tests).
- Changed: `src/components/engine/ScriptMessage.tsx` (thumbs up/down, copied signal),
  `src/app/api/chats/[id]/messages/route.ts` (retrieval), `src/app/(main)/profile/page.tsx` (consent card),
  `src/app/(hidden)/admin/page.tsx` ("Learning" tab), `src/app/privacy/page.tsx`.

### Tested
- `npx tsc --noEmit`, `npm run build` pass; `npm test` 184 / 190 (the same 6 old failures); new routes return 401
  signed out. Not tested yet: the migration on the live database, the anonymizer on real text, the admin tab and
  the thumbs on a phone (after the migration).
- Known gap: a thumbs choice is not shown again when an old chat is reopened (it is saved; only the button state resets).

---

## Phase 3: profile and personalization - APPROVED 2026-12-02

**One database step:** apply `supabase/migrations/20261204000001_profile_personalization.sql` (adds `audience`,
`content_style`, `personalization_updated_at` to profiles; CHECK row all `true`). Supabase shows its "destructive
operations" warning because of `drop constraint if exists` (only the length checks on the two new columns): click
"Run query". Until then everything works except the audience and content style boxes (shown disabled with a note).

### What users get
- **Profile photo with crop:** pick a JPG, PNG or WebP up to 5 MB, then drag to position and zoom (slider, buttons
  or arrow keys) inside a circle guide. The browser makes a 512 x 512 WebP (JPEG where WebP cannot be written) and
  only that is uploaded. The replaced photo file is deleted from storage. Storage was already secure (the bucket
  enforces 5 MB and image types; each user can only write and delete in their own folder).
- **Photo in the navbar** (desktop button and menu, and a small photo next to the bell on phones) and next to chat
  messages; both refresh as soon as the photo or name changes.
- **Your personalization** (Profile, Settings tab, also linked from Edit Profile): who you are, experience, where you
  post, goals, **audience** and **content style** (new), language, city and country. Save, or **Clear my
  personalization** (asks first). Clearing keeps the account, name, photo, niches and onboarding.
- The Creator Engine already reads all of it on every message (Phase 2 `src/lib/chat/profile.ts`), so edits apply
  to the next message.

### Files
- New: `src/components/profile/AvatarCropper.tsx`, `src/components/profile/PersonalizationCard.tsx`,
  `src/app/api/personalization/route.ts` (GET / POST / DELETE, known options only, free text capped at 300),
  `supabase/migrations/20261204000001_profile_personalization.sql`, `tests/profile-personalization.test.mjs` (6 tests).
- Changed: `src/components/profile/ProfileMedia.tsx` (checks, cropper, old file removal, profile-updated event),
  `src/app/(main)/profile/page.tsx` (card in Settings, link from Edit Profile, name change refreshes the navbar),
  `src/components/layout/Header.tsx` (photo + database name), `src/app/(main)/script-generator/page.tsx`
  (reloads the photo when it changes).

**Applied 2026-12-02 by the owner:** migration `20261204000001_profile_personalization.sql` (CHECK both `true`;
verified from the app) and Supabase Redirect URL `https://*.trycloudflare.com/**` (Google sign-in and email links
now return to the test link).

### Fix during Phase 3: sign-in ended on "localhost" (commit `f52c4dd`)
- After the tunnel address was allowed in Supabase, Google sign-in and email links came back to the test link, but
  the sign-in return route (`src/app/(auth)/callback/route.ts`) built its next address from the server's own view
  (`http://localhost:3100` behind the tunnel), so phones were sent to "localhost" ("Safari can't connect").
- It now uses the address the user is actually on (`requestBaseUrl`, already used by the payment return).
  Verified through the tunnel: before `https://localhost:3100/signin...`, after `https://<test link>/signin...`.
  Regression test in `tests/auth-redirect.test.mjs`. The live site was never affected (Vercel sees its real address).

### Fix during Phase 3: testers landing on the live site (commit `53a7895`)
- A friend opened the test link but saw the old Creator Engine: Google sign-in (and email confirmation links) send
  people to the live site, because Supabase only returns users to allow-listed addresses and the tunnel address is
  not on the list. The live site still runs the old code.
- Test builds now show a yellow **Test · <code version>** label next to the logo (only on the tunnel or local
  addresses, never on the live site), and the sign-in and sign-up pages there say to use email and password
  (`src/lib/preview.ts`, `src/components/layout/PreviewBadge.tsx`; build version from git in `next.config.ts`).
- Real fix (owner's Supabase setting): add `https://*.trycloudflare.com/**` to Authentication -> URL Configuration
  -> Redirect URLs. Then Google sign-in works on the test link too.

### Tested
- `npx tsc --noEmit`, `npm run build` pass; `npm test` 173 / 179 (the same 6 old failures).
- Live database: `avatar_url` and `bio` exist (photos work now); `audience` needs the new migration.
- Not tested: the crop dialog and pages on a phone (no browser here). See the release checklist (Phase 3).

---

## Phase 2: Creator Engine chat system - APPROVED 2026-12-02

**Needs one database step before it works:** apply `supabase/migrations/20261203000001_creator_engine_chats.sql`
in the Supabase SQL Editor (additive only; the last row of its CHECK query must be all `true`). Until then the
Creator Engine shows "Chat history is not switched on yet" and cannot send messages.

### What users get
1. **Conversation memory:** every chat keeps its full back-and-forth in the database. Each reply is built from the
   earlier messages in that chat (the latest script in full, older scripts shortened) plus the summary of the chat
   it continues, so users can say "make it shorter", "new hook", "in French".
2. **Intent detection** before every reply: script / conversation / clarifying question. Fast rules for obvious cases,
   then a short Gemini classification; when unsure it asks one short question instead of guessing. Only script
   requests produce a timed script; conversation replies are brief and plain.
3. **"How to bring it to life"** after every script: 2 to 3 lines (delivery, visuals, filming) specific to that script.
4. **Any length:** 15 seconds to 30 minutes. Presets 30s, 1 min, 1m 30s, 2 min, 5 min (each shown once; fixes the
   "120s twice" bug) plus a custom field that takes seconds or minutes ("45", "3m", "1:30", "15 min"). A length typed
   in the message ("a 5 minute script") wins. Estimated runtime and word range are shown.
   - Up to 3 minutes: the original one-pass writer (same training documents), now aiming at 140 to 160 words a
     minute instead of "140 max, shorter is better".
   - Over 3 minutes: written in sections (outline, then each section with its own word budget at 150 wpm; up to 3
     drafts per section, closest kept). Timing marks are computed from the plan so they add up exactly.
5. **Personal replies:** the user's niche and onboarding answers (and bio) go into every request; replies can say
   "Since you chose Content Creation and want to grow your followers...". Phase 3 adds more profile fields.
6. **Chat sidebar:** current niche at the top, New chat under it, then this niche's chats (auto-titled, renamable,
   deletable, newest first). Slide-in drawer on phones. A chat is created on the first message (no empty chats).
7. **Niche switcher** (tap the niche): pick a live niche, then "Everywhere" (Creators page and Creator Engine open on
   it, remembered on this device) or "Only here", and "Add to my niches" when it is not saved yet. Each niche keeps
   its own chats; switching hides the others and switching back reopens the last chat used there. No default niche:
   the Creators page now follows the remembered niche or the user's first saved niche (no hard-coded fallback).
8. **Chat limit:** 40 messages or about 60,000 tokens, whichever first (`src/lib/chat/config.ts`). Warning at 80% with
   "Continue in a new chat now". At the limit: modal "This chat is complete.", a summary (goals, decisions, scripts
   written, preferences), a new chat seeded with it, and "Continue in new chat". The server refuses new messages in a
   full chat.
9. **Typing:** a real textarea with `spellCheck`, `autoCorrect`, `autoCapitalize="sentences"`, `autoComplete`,
   `enterKeyHint`; it grows with the text. On phones Enter makes a new line (send with the button); on desktop Enter
   sends. Suggestions from the niche's starters and the user's chat titles appear while typing (tap, or Tab on desktop).
10. **Message identity:** the user's profile photo (or initials) and "You" next to their messages; the CreatorLab logo
    and "CreatorLab" next to every reply. `/api/me` now returns `avatarUrl`.

Kept from the old page: pen-icon drafts from a video, 7-day web sources added to a message, pasted long text folded
into a note, 5,000-character limit (message + notes), copy / edit / timing views, .txt download, background sound
offer, stop button, the daily script limit (only script requests count; conversation does not).

### New files
- `supabase/migrations/20261203000001_creator_engine_chats.sql`: `chats`, `chat_messages` (own rows only, RLS),
  `generated_scripts.chat_id / input / duration_seconds`.
- `src/lib/chat/`: `config.ts` (limits, durations, pacing), `intent.ts`, `llm.ts` (Gemini client; waits and retries
  on the per-minute limit), `engine.ts` (history, prompts, hint, summary, titles), `longform.ts` + `plan.ts` (long
  scripts), `profile.ts` (personalization), `store.ts` (database), `client.ts` (browser helpers, starters).
- `src/app/api/chats/route.ts` (list, create), `[id]/route.ts` (open, rename, delete), `[id]/messages/route.ts`
  (send, streamed reply), `[id]/continue/route.ts` (summary hand-over); `src/app/api/my-niches/route.ts` (add a niche).
- `src/lib/scripts/quota.ts`: one place for the script limit (payments off or on).
- `src/components/engine/`: `ChatSidebar`, `NicheSwitchModal`, `ChatLimit`, `DurationPicker`, `ScriptMessage`,
  `ScriptText`, `MessageAvatar`, `useEngineBilling` (the paid-plan UI, dormant while payments are paused).
- `tests/creator-engine-chat.test.mjs` (12 tests), `tests/_engine-source.mjs`.

### Changed files
- `src/app/(main)/script-generator/page.tsx`: rebuilt as the chat (was one 1,552-line component).
- `src/lib/scripts/gemini.ts`: one-pass prompt takes the chat context and targets 140 to 160 words a minute.
- `src/lib/scripts/storage.ts`: saved scripts can link to their chat, input and requested length.
- `src/app/api/scripts/generate/route.ts`: **security fix** - no longer accepts a Gemini key sent from the browser.
- `src/app/api/me/route.ts`: returns the profile photo URL.
- `src/app/(main)/creators/page.tsx`: no hard-coded niche; follows the remembered or first saved niche.
- `src/app/privacy/page.tsx`, `src/app/page.tsx` (FAQ), `src/components/layout/Footer.tsx`: chats are now stored
  (private to the user, deletable, not used for training without consent).
- `tsconfig.json`: `allowImportingTsExtensions` (lets plain-Node tests import modules that import each other).
- Tests pointed at the engine's new files; two assertions changed on purpose (history list per niche instead of the
  old drawer; paid UI moved to `useEngineBilling`).

### SRS changes this phase makes (owner decisions)
- FR-31 (120 s cap): replaced by 15 s to 30 min.
- FR-33 (zero storage of notes): relaxed; chats are stored for the user only (decision 2, 2026-12-02).

### Tested
- `npx tsc --noEmit` pass; `npm run build` pass; `npm test` 164 / 170 (the same 6 old failures).
- Live against Gemini (no database): the 10 sample messages all routed correctly (6 by rules, 4 by AI: "How do I grow
  on TikTok?" chat, "5 hook ideas" chat, "I sell shoes in Douala" clarify); a 60 s script = 144 words (~58 s) in 3 s
  with a specific hint; **5 min = 751 words (~5:00) in 15 s; 15 min = 2,192 words (~14:37, 14 sections) in 77 s**
  including one 35 s wait for Gemini's per-minute limit; the hand-over summary lists only scripts really written.
- Found and fixed while testing: the full training pack is ~62k tokens per call, so long scripts hit Gemini's
  per-minute limit. Long scripts now send a compact rulebook (~9k tokens) and wait and retry on the limit; short
  scripts still get the full pack. Sections came back short; now about 1 section per minute, closing capped at 45 s,
  best of 3 drafts. The summary invented a script that was only requested; fixed.
- **Not tested:** the signed-in UI on a phone (Chrome extension not connected; needs the migration and an account),
  and the complete chat flow against the database. Steps are in `docs/manuals/release-checklist.md` (Phase 2).

**Migration applied:** owner ran `20261203000001_creator_engine_chats.sql` on the live project on 2026-12-02 (CHECK all
`true`; first attempt was stopped by Supabase's "destructive operations" warning, caused by `drop policy if exists` /
`revoke`, which touch only the new tables). Verified from the app: tables present, signed-out access denied.

### Fixes after the owner's first test (2026-12-02, commit `afcbc09`)
- The phone screenshot was the live site (creator-lab-beta.vercel.app), which still runs the old code; nothing is
  deployed. Phase 1 and 2 only exist on the preview link.
- The message box was pushed below the screen on desktop (page height not capped); fixed.
- Typing "hi" suggested "...this week" (matched inside words); suggestions now match word starts, 3+ letters.
- "Chat history is not set up" did not say how to fix it: admins now see the exact steps; users see a
  short "being set up" note and no message box until it works.

- Phone (second test): the page could scroll under the site header on iPhone (page slightly taller than the
  visible screen); the engine now locks page scrolling and snaps back after the keyboard closes. The message box was a
  third of the screen: on phones the length is one "Length 1 min" button that opens the choices, on the same row as
  search and send (desktop keeps the presets inline, also on one row).

- Phone (third test): the Site theme panel ran off the left edge of the screen (it was pinned to the settings
  button, which is not at the screen edge on phones). On phones it is now pinned to the screen under the header
  (`src/components/layout/ThemeSettings.tsx`); desktop unchanged.

### Risks and notes
- A 30-minute script makes about 32 AI calls; with per-minute waits it can take 3 to 5 minutes and may pass Vercel's
  time limit (`maxDuration = 300`). 15 minutes is comfortable.
- The Gemini free tier may use prompts to improve Google's products. If chats contain private business details,
  consider the paid tier (not verified here; check the Google AI Studio plan).

---

## Phase 1: payments paused, everything open (commit `b4d6d5d`) - APPROVED 2026-12-02

**Switch:** `PAYMENTS_ENABLED` (off unless exactly `true`), copied at build time into
`NEXT_PUBLIC_PAYMENTS_ENABLED` by `next.config.ts`. Helper: `paymentsEnabled()` in `src/lib/payments/flag.ts`.
Full details and re-enable steps: `PAYMENTS_README.md`.

### New files
- `src/lib/payments/flag.ts`: the switch (`paymentsEnabled()`, `OPEN_PLAN = "open"`).
- `src/lib/payments/guard.ts`: `paymentsPausedResponse()`, 404 for payment API routes while paused.
- `src/lib/scripts/limits.ts`: fair-use daily script limit (default 20, `open_daily_script_limit`, UTC day, admins
  unlimited), atomic reserve via the existing `reserve_script_slot` function, shared `releaseScriptSlot`.
- `PAYMENTS_README.md`: where payment lives, what is gated, how to re-enable.
- `tests/payments-paused.test.mjs`: 8 tests for the paused behaviour.

### Server (content open to everyone, enforced on the server)
- `src/app/api/outliers/route.ts`: every card sent in full; no plan lookup while paused.
- `src/lib/analysis/insight-server.ts`: `canUseVideo()` always true while paused.
- `src/app/api/video-analysis/route.ts`, `src/app/api/video-draft/route.ts`: no plan check while paused
  ("Why this worked" and the pen-icon draft work on every video).
- `src/app/api/profile/route.ts`: all recommended videos, no `lockedTopics`.
- `src/app/api/scripts/generate/route.ts`: paused path uses only the fair-use limit; paid-plan path unchanged
  behind the flag. Failed generations give the slot back.
- `src/app/api/sound/compose/route.ts`: 20 sounds an hour for everyone while paused.
- `src/app/api/me/route.ts`: reports `plan: "open"` while paused.
- `src/app/api/billing`, `/api/entitlement`, `/api/plans`, `/api/payments/checkout`, `/api/payments/status`: 404.
- `src/app/api/payments/webhook/route.ts`: unchanged behaviour, comment explains why it stays on.
- `src/middleware.ts`: `/billing`, `/billing/checkout`, `/billing/return` redirect to `/niches`.
- `src/app/api/admin/settings/route.ts`: accepts `open_daily_script_limit` (0 to 1000).

### UI (no payment wording anywhere while paused)
- `src/components/layout/Header.tsx`: no Subscribe button, plan badge or "Plan & Billing" (desktop and mobile).
- `src/app/page.tsx`: pricing section hidden, `/api/plans` not requested.
- `src/components/layout/Footer.tsx`: "Pricing" link hidden.
- `src/components/billing/useEntitlement.tsx`: dormant (no `/api/billing` request, no popup).
- `src/app/(main)/creators/page.tsx`: locked cards never drawn.
- `src/app/(main)/script-generator/page.tsx`: no plan line, out-of-scripts banner, countdown or upgrade popup; when
  the daily limit is reached the reason shows in the chat and the typed text is kept.
- `src/app/(main)/profile/page.tsx`: "locked on the free plan" notice hidden.
- `src/components/admin/AdminPanels.tsx`: limit field edits the fair-use limit; price editor replaced by a
  "Payments paused" note (saved prices kept).
- `src/app/terms/page.tsx`: Pro/Fapshi section replaced by a short "Usage limits" section.
- `src/app/privacy/page.tsx`: Fapshi and payment-collection text hidden; still says payment records from past
  purchases are kept.

### Kept (not deleted)
Payment code (`src/lib/payments/*`, `src/components/billing/*`, billing pages, payment routes), the `payments` and
`subscriptions` tables, `grant_pro_for_payment`, saved prices in `app_settings`, existing payment records, Fapshi env keys.

### Tests and checks
- `npx tsc --noEmit`: pass. `npm run build`: pass.
- `npm test`: 152 / 158 pass. The 6 failures existed before Phase 1 (video-analysis tests tied to the
  checkpoint commit `5e9116d`). `tests/plans-flow.test.mjs` updated for the new rule.
- Against the built app: payment APIs 404, `/billing*` → `/niches`, webhook still rejects requests without its
  secret, landing / Terms / Privacy contain no pricing, "XAF" or Fapshi text.
- Not yet done: phone-width visual check and signed-in pages (Chrome extension not connected; owner testing via the
  tunnel link).
- `next lint`: ESLint is not configured in this project (the command only opens a setup prompt). Not added.

### Found, not changed
- `src/components/landing/FaqSection.tsx` and `TestimonialsSection.tsx` are unused and contain old subscription text
  and testimonials that are not real. Recommend deleting them.
- `/api/scripts/generate` accepts a Gemini key sent from the browser (`api_key` body field or `x-gemini-api-key`
  header). Recommend removing it (planned for Phase 2).

---

## Tooling and preview (not part of the code)

- 2026-12-02: installed `cloudflared` 2026.11.2 (Cloudflare, via winget) on the development PC.
- Preview = local production build (`next start -p 3100`) + Cloudflare quick tunnel
  (`cloudflared tunnel --url http://localhost:3100`). The link is random, changes every time the tunnel restarts,
  and only works while the PC, the server and the tunnel are running.
- The preview uses the **live** Supabase database: accounts, scripts and activity created there are real.
- Sign-up confirmation emails and Google sign-in return to the live site unless
  `https://*.trycloudflare.com/**` is added in Supabase → Authentication → URL Configuration → Redirect URLs.

### How to restart the preview
```bash
npm run build                                   # after code changes
npx next start -p 3100                          # terminal 1
cloudflared tunnel --url http://localhost:3100  # terminal 2, prints the https://….trycloudflare.com link
```

---

## Documentation

- 2026-12-02: `CHANGES.md` (this file) created to record every change and decision.
- 2026-12-02: `PAYMENTS_README.md` (Phase 1).
- 2026-12-02: **User manual** written as a shareable document (can be exported to Word or PDF):
  https://claude.ai/artifact/VVonPLiY1cgHWkbQMh1Px4. It describes the app as it is after Phase 1 and must be
  updated as later phases change the Creator Engine, profile, help and notifications.

- 2026-12-02: **Admin manual** (shared doc): https://claude.ai/artifact/Y4UBiZ4ncQGwMYVszchtrj
- 2026-12-02: **Curator manual** (shared doc): https://claude.ai/artifact/M5Abt1Krzm1XU3zRak6TcA
- 2026-12-02: `docs/manuals/`: index (`README.md`), `developer-setup.md`, `deployment-runbook.md`,
  `database-reference.md`, `privacy-data-handling.md`, `incident-playbook.md`, `release-checklist.md`
  (includes the Phase 1 phone test list).
- Owner did NOT add the tunnel address to Supabase Redirect URLs (decision 2026-12-02): on the preview link, sign in
  with email + password; confirmation emails and Google sign-in land on the live site.

### Manuals list (all requested by the owner, all now written)
1. **Admin manual**: admin portal on the secret path, settings (daily script limit), role invitations, curators,
   audit log, broadcasts, and later the "What's new" announcements and example review (Phase 4 and 6).
2. **Curator manual**: adding creators and videos, source templates, thumbnails, criteria, regenerating analyses.
3. **Developer setup and architecture guide**: stack, folders, env variables (names only), tests, preview tunnel.
   The current `README.md` is outdated (mentions Tavily and "120s scripts").
4. **Deployment and operations runbook**: Vercel settings, environment variables, applying SQL migrations in order,
   rollback, re-enabling payments, cron jobs (Phase 4).
5. **Database / migrations reference**: tables, row-level security rules, database functions, which migration adds what.
6. **Privacy and data-handling procedure**: what is stored, retention, handling deletion and data requests,
   consent for the learning loop (Phase 4), PII stripping.
7. **Incident and support playbook**: Gemini quota or outage, Supabase outage, payment questions, abuse.
8. **QA / release checklist**: the phone-width checks and test accounts to run before each deploy (extends `TESTING.md`).
