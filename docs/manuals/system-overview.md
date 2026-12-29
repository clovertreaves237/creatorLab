# System overview

Who this is for: system analysts and developers who need to understand how CreatorLab fits together, what each part
does, and what state it is in. State as of 2026-12-02 (branch `open-platform-updates`, Phases 1-6 built).

## 1. What the system does

CreatorLab helps short-form creators (Cameroon and Africa first) to:
1. **Study outliers:** curated creators per niche, ranked; their videos with public numbers (YouTube, TikTok).
2. **Understand why:** "Why this worked", an AI analysis of a video.
3. **Make their own:** the Creator Engine, a chat that writes timed scripts, gives ideas and answers questions.

Three live niches: **Branding & Marketing**, **Content Creation**, **Tech News** (two more are "coming soon").

## 2. Architecture

```
 Phone / desktop browser
        │  HTTPS
        ▼
 Next.js 15 app (React 19, TypeScript, Tailwind)  ── hosted on Vercel (live) / local + Cloudflare tunnel (preview)
   ├─ Pages (src/app/...)                      UI, sketchbook design system
   ├─ Middleware (src/middleware.ts)           session, email-verified gate, onboarding gate, secret admin path,
   │                                           cross-site write check, paused-billing redirect
   └─ API routes (src/app/api/...)             all reads/writes go through these or Supabase with row-level security
        │
        ├─► Supabase (Postgres + Auth + Storage) one project = the live database
        │      row-level security on every table; SQL functions for staff actions; pg_cron weekly job
        ├─► Google Gemini (REST)                scripts, chat replies, intent, analyses, hints, summaries
        ├─► YouTube Data API                    curator lookups, admin refresh, topic search
        ├─► Gmail (nodemailer)                  invitation emails
        └─► Fapshi (dormant)                    mobile-money payments, only when PAYMENTS_ENABLED=true
```

Key folders: `src/app` (pages + API), `src/components` (UI), `src/lib` (logic), `supabase/migrations` (database),
`training-rules/` (the script rules per niche, read at runtime), `tests/` (Node test runner).

## 3. Features and their state

| Feature | Where (users) | Main code | State |
|---|---|---|---|
| Sign up / sign in (email, Google), email verification | /signup, /signin | `src/app/(auth)`, `src/app/(auth)/callback/route.ts` | Live + update (callback fix for preview) |
| Onboarding questions + niches | /onboarding | `src/app/api/onboarding` | Live |
| Niches (save / remove) | /niches | `src/app/(main)/niches` | Live |
| Outlier cards per niche | /niches/<niche> (old /creators links forward); niche picker /niches?change=1; header niche switcher | `src/app/api/outliers`, `src/lib/outliers` | Update: **all cards open to everyone** (Phase 1) |
| Video window and player | Creators card (thumbnail, Watch on page) | `src/components/creators/VideoModal.tsx`, `YouTubePlayer.tsx`, `src/components/ui/useDismiss.ts` | Live; YouTube plays on the page (privacy player, inline on phones), notice when a channel blocks other sites; X, tap outside, Escape, Back close it |
| "Why this worked" | Creators card | `src/app/api/video-analysis`, `src/lib/analysis` | Live; open to all; reads fall back to the user's access if the service key is rejected; each AI model capped (14 s) so a model that hangs is skipped; cache fills once the service key works |
| **Feed: cards, Watch mode, Saved, tracks** | /niches/<niche> | `src/components/feed/*`, `src/lib/learning/tracks.ts`, `src/app/api/library`, migration 19 | **New (redesign Phase 2)**; notes/tracks/Save wait for migration 19 |
| **Video comments (tagged)** | Creators card (speech bubble + count), video window "Discussion"; Admin > Comments | `src/components/comments/VideoComments.tsx`, `src/app/api/videos/[id]/comments`, `src/app/api/comments/**`, `src/lib/comments/shared.ts`, migration 18 | **New (2026-12-29)**; waits for migration 18 |
| **Shared video page (public)** | /niches/<niche>/v/<id> | `src/app/(main)/niches/[niche]/v/[id]`, `src/components/feed/PublicVideo.tsx`, `src/lib/videos/public.ts` | **New (redesign Phase 3)**: plays for signed-out visitors, link previews |
| **Share a video** | Creators card and video window (Share) | `src/components/share/ShareButton.tsx`, `src/app/api/videos/[id]` (opens `/creators?niche=..&video=..`) | **New (2026-12-29)**; phone share menu or copied link |
| Pen icon draft | Creators card | `src/app/api/video-draft` | Live; open to all |
| Topic search (period filter: 24 h to 30 days, 7 by default) | /search (Topics tab), Creator Engine (7 days) | `src/app/api/search`, `src/lib/search/niche-query.ts` | Live; every search anchored to the user's niche, off-niche results dropped (2026-12-05) |
| **Creator Engine chat** | /script-generator | `src/app/api/chats/**`, `src/lib/chat/*`, `src/components/engine/*` | **New (Phase 2)** |
| Old one-shot script API | (no UI now) | `src/app/api/scripts/generate` | Kept for compatibility |
| Background sound for a script | Creator Engine | `src/app/api/sound/compose`, `src/lib/sound` | Live |
| Script history (view, delete) | Profile > Script History | `src/app/api/scripts/history` | Live |
| Profile photo (crop, resize), cover, bio | /profile | `src/components/profile/ProfileMedia.tsx`, `AvatarCropper.tsx` | **New crop/resize (Phase 3)** |
| Personalization (goals, platforms, audience, style...) | Profile > Settings | `src/app/api/personalization`, `src/lib/chat/profile.ts` | **New (Phase 3)** |
| Improvement opt-in, thumbs, copied | Profile > Settings, script cards | `src/app/api/consent`, `src/app/api/scripts/feedback` | **New (Phase 4)** |
| Example library + review queue | Admin > Learning | `src/app/api/admin/learning/**`, migration 12 | **New (Phase 4)** |
| Help Center + first-time tour | /help, tour on first visit | `src/components/help/*`, `src/lib/help/articles.ts` | **New (Phase 5)** |
| Feedback (send, was this helpful, what went wrong) | menu, /help, script cards | `src/app/api/feedback`, `src/components/feedback/*` | **New (Phase 5)** |
| Admin feedback inbox | Admin > Feedback | `src/app/api/admin/feedback` | **New (Phase 5)** |
| Notifications (bell) | header | `src/app/api/notifications` | Live; announcements added (Phase 6) |
| **Managed FAQ** | landing page, Help Center; Admin > FAQ | `src/app/api/faqs`, `src/app/api/admin/faqs`, `src/lib/faq/shared.ts`, `src/components/admin/FaqPanel.tsx` | **New**; built-in copy if the table is unavailable |
| **What's new + announcements** | /whats-new, bell; Admin > Announcements | `src/app/api/announcements`, `src/app/api/admin/announcements`, `src/components/notifications/WhatsNew.tsx` | **New (Phase 6)** |
| **Phone notifications (web push)** | What's new, Profile > Settings | `public/sw.js`, `src/app/api/push`, `src/lib/push/server.ts` | **New (Phase 6)**, opt-in per device |
| **Language: English / French** | header EN / FR (phones: menu > Language) | `src/lib/i18n/*`, `src/components/i18n/LanguageProvider.tsx` | **New**; admin/curator portals and legal text stay English |
| Themes (Sketchbook, Studio Clay, Signal Grid) + accent colour palette | header settings | `src/lib/theme` (`accent.ts`), `src/app/themes.css`, `src/components/layout/ThemeSettings.tsx` | Live; **accent palette new** |
| Admin portal (secret path) | Admin Portal link (admins only) | `src/app/(hidden)/admin`, `src/components/admin/*` | Live + Learning and Feedback tabs |
| Curator workspace | Profile > Curator Workspace | `src/app/(hidden)/curator`, `src/app/api/curator/*` | Live |
| Payments, plans, billing pages | (hidden) | `src/lib/payments`, `src/app/api/payments/*`, `/billing` | **Paused** (`PAYMENTS_ENABLED` off) |
| Legal pages | /privacy, /terms | `src/app/privacy`, `src/app/terms` | Updated for chats, opt-in, paused payments |

## 4. Roles and permissions

Roles live only in `profiles.role` (never in user-editable metadata). Staff roles change through SQL functions
(invite -> accept; super admin for admins). Every staff action is written to `audit_log`.

| Can... | Visitor | User | Curator | Admin | Super admin |
|---|---|---|---|---|---|
| Landing, Help, Privacy, Terms | ✓ | ✓ | ✓ | ✓ | ✓ |
| Creators, Why this worked, Creator Engine, profile | | ✓ | ✓ | ✓ | ✓ |
| Write scripts (daily limit) | | 20/day | 20/day | no limit | no limit |
| Add/edit creators and videos, rebuild an analysis | | | ✓ | ✓ | ✓ |
| Admin portal (secret path; others get 404) | | | | ✓ | ✓ |
| Invite curators / review examples / reply to feedback / settings | | | | ✓ | ✓ |
| Invite or remove admins | | | | | ✓ |
| Read another user's chats or scripts | never (row-level security) | | | | |

## 5. Main data flows

**Creator Engine message** (`POST /api/chats/:id/messages`): save the user's message → decide intent (rules, then a
short Gemini call; unclear = ask) → for a chat answer: stream a short reply built from the whole chat + profile → for a
script: check the daily limit (`src/lib/scripts/quota.ts`), add the user's recent topics and up to 2 approved
examples, write it (≤ 3 min: original writer with the full niche rules; longer: outline + sections with word budgets
and a compact rulebook) → add the "How to bring it to life" hint → save the script and the reply → update the chat's
length counters (40 messages / ~60k tokens) → at the limit: summary hand-over to a new chat. The reply is saved even if
the phone's connection drops; the phone picks it up.

**Learning loop:** users opt in → their thumbs-up / copied scripts are collected weekly (Monday 03:00 UTC, pg_cron) or
on "Collect now" → anonymized in the database (own names, emails, phones) → admin approves/edits/rejects → approved
examples are retrieved as style references for new scripts in that niche. Withdrawal or deletion removes them.

**Feedback:** user sends (kind, rating, message; page and device attached) → admin Feedback tab → reply → the user's
bell and Help > Your feedback.

**Announcements:** admin publishes (Admin > Announcements) → `publish_announcement` adds one bell notification per
targeted user → optional web push to users who switched it on (`announcement_push_targets` → `web-push` →
`record_push_result`, dead devices removed) → users read it under the bell or on /whats-new (read/unread per user).
Nothing is published automatically.

**Outliers:** `/api/outliers` reads creators/videos/snapshots (service key if set, else the user's access) → ranks →
pages of 12 per platform → the browser caches per niche.

## 6. Settings and limits (where to change them)

| Setting | Value | Where |
|---|---|---|
| Payments | off | `PAYMENTS_ENABLED` env (build time) |
| Scripts per user per day (while free) | 20 (0 = no limit; admins unlimited; resets 00:00 UTC) | Admin > Settings (`app_settings.open_daily_script_limit`) |
| Chat length | 40 messages or ~60,000 tokens, warning at 80% | `src/lib/chat/config.ts` (`CHAT_LIMITS`) |
| Script length | 15 s to 30 min; presets 30s, 1 min, 1m30s, 2 min, 5 min; one-pass up to 180 s | `src/lib/chat/config.ts` (`DURATION`) |
| Spoken pace | 140-160 words a minute, aim 150 | `src/lib/chat/config.ts` (`WPM`) |
| Message + notes length | 5,000 characters | `src/lib/chat/config.ts` |
| Chat messages per user per hour | 120 | `src/app/api/chats/[id]/messages/route.ts` |
| Feedback per user per hour | 30 | `src/app/api/feedback/route.ts` |
| Sounds per user per hour (while free) | 20 | `src/app/api/sound/compose/route.ts` |
| AI address and models | default `https://generativelanguage.googleapis.com/v1beta`; main `gemini-3.5-flash-lite`, backup `gemini-flash-lite-latest`, "Why this worked" `gemini-flash-latest` | Admin > AI model & key (`app_settings` keys `ai_*`; defaults in `src/lib/ai/settings.ts`; address: super admin only) |
| Example collection | weekly, last 8 days | migration 12 (pg_cron job `creatorlab-collect-examples`) |

## 7. External services and accounts

| Service | Used for | Account / key |
|---|---|---|
| Vercel | hosting, deploys from GitHub `main` | owner's Vercel project |
| GitHub | code (`clovertreaves237/creatorLab`) | owner |
| Supabase (project `ityvcaemytqurgkhfnju`, free plan) | database, auth, storage, cron | `NEXT_PUBLIC_SUPABASE_URL`, anon key; service key not set locally |
| Google AI Studio (Gemini) | all AI text | `GEMINI_API_KEY` (check the plan: the free tier may use prompts to improve Google products) |
| Google Cloud (YouTube Data API) | video data, search | `YOUTUBE_API_KEY` |
| Gmail | invitation emails | `GMAIL_USER`, app password |
| Fapshi | payments (dormant) | `FAPSHI_*` |
| Cloudflare quick tunnel | preview link (no account) | `cloudflared` on the developer PC |
| Browser push services (Google FCM, Apple, Mozilla) | delivering phone notifications | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (server only), `VAPID_SUBJECT` |
