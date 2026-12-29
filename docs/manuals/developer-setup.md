# Developer setup and architecture

Read first: [System overview](system-overview.md) (how it fits together) and [Project history](project-history.md)
(how it got here, open items). This page is about running and changing the code.

## Stack
- **Next.js 15** (App Router), **React 19**, **TypeScript**, **Tailwind 3** with the sketchbook design system
  (`CLAUDE.md`, `src/app/globals.css`, `src/components/ui/HandDrawn.tsx`, three themes in `src/app/themes.css`).
- **Supabase**: Postgres with row-level security, Auth (email + Google), Storage (`thumbnails`, `profile-media`).
- **Google Gemini** (REST, streaming) for scripts and "Why this worked"; **YouTube Data API** for video data.
- **Vercel** hosting (region `dub1`). Gmail (nodemailer) for invitation emails.
- Payments (Fapshi) are paused behind `PAYMENTS_ENABLED`; see `PAYMENTS_README.md`.

## First-time setup
1. Node 20 or newer (developed on Node 26). `npm install`.
2. `cp .env.example .env.local` and fill it in. Never commit `.env.local`. Only `NEXT_PUBLIC_*` values reach the browser.

   | Variable | Needed for |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | everything |
   | `NEXT_PUBLIC_APP_URL` | links in emails and metadata |
   | `GEMINI_API_KEY` | scripts, analyses, sounds |
   | `YOUTUBE_API_KEY` | curator YouTube lookups, admin refresh |
   | `ADMIN_PORTAL_PATH` | the secret admin path (8+ characters) |
   | `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `EMAIL_FROM_NAME` | invitation emails |
   | `SUPABASE_SERVICE_ROLE_KEY` | server reads that bypass row-level security (outliers fall back without it), payments |
   | `PAYMENTS_ENABLED` | `true` to turn paid plans back on (build time) |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | phone notifications for announcements (`npx web-push generate-vapid-keys`) |
   | `FAPSHI_API_USER`, `FAPSHI_API_KEY`, `FAPSHI_BASE_URL`, `FAPSHI_WEBHOOK_SECRET` | payments only |
3. Database: apply every file in `supabase/migrations/` in name order (see `database-reference.md`).
4. `npm run dev` → http://localhost:3000.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | dev server with hot reload |
| `npm run build` / `npm start` | production build / serve it |
| `npm test` | Node test runner over `tests/*.test.mjs` (TypeScript imported directly) |
| `npx tsc --noEmit` | type-check |
| (AI calls) | Never write an AI address or model name in code: use `getAiSettings()` + `modelUrl()` / `textModels()` from `src/lib/ai/config.ts` (tests fail otherwise). |
| (language) | Every visible sentence goes through `t("English text")` (`useLanguage()` in client components, `await getT()` in server components) and needs a French entry in `src/lib/i18n/fr.ts`; `tests/i18n.test.mjs` fails otherwise. Text from the database: `tx(text)`. |
| `npm run lint` | ESLint (`eslint.config.mjs`): must show 0 errors and 0 warnings (also runs during `npm run build`) |

Known test state (Phase 5, 2026-12-02): 194 / 200 pass; 6 video-analysis tests fail since checkpoint `5e9116d`
(they describe an older analysis feature; see Project history, Open items). Tests are mostly source checks plus pure
functions imported directly (`src/lib/chat/config.ts`, `intent.ts`, `plan.ts`, `src/lib/help/articles.ts`, ...).

## Phone preview without deploying
Local production build + Cloudflare quick tunnel (random public HTTPS link, changes on every restart):
```bash
npm run build
npx next start -p 3100
cloudflared tunnel --url http://localhost:3100
```
The preview uses the live Supabase project. `https://*.trycloudflare.com/**` is in Supabase → Authentication →
URL Configuration → Redirect URLs (added 2026-12-02), so Google sign-in and email links return to the test link.
If it is ever removed, they return to the live site instead.

Sharing the preview with testers:
- Send the plain address (`https://<random>.trycloudflare.com`), not a link with `?chat=…` (chats are private;
  another account just sees its own chats).
- Test builds show a yellow **Test · <code version>** label next to the logo. No label = the tester is on the live
  site (usually after Google sign-in or an email link). Ask them to type the test address again and sign in with
  email and password.
- The label's version is the git commit at build time (`NEXT_PUBLIC_BUILD_ID` in `next.config.ts`): commit, then
  build, so the label matches `git log`.

## Folder map
| Path | Contents |
|---|---|
| `src/app/(main)/` | signed-in pages: niches, creators, search, script-generator (Creator Engine), profile, account, onboarding, billing (paused) |
| `src/app/(auth)/` | sign in, sign up, verify email, OAuth callback |
| `src/app/(hidden)/` | admin and curator pages, reachable only through the secret path / profile tab |
| `src/app/api/` | route handlers (outliers, scripts, video-analysis, video-draft, search, sound, profile, notifications, admin/*, curator/*, payments/*) |
| `src/middleware.ts` | session refresh, email-verified gate, onboarding gate, secret admin path, CSRF check, paused billing redirect |
| `src/lib/auth/` | `requireRole()`, roles from `profiles.role` only, admin path matching |
| `src/lib/scripts/` | Gemini prompt + streaming (`gemini.ts`), storage, fair-use limits (`limits.ts`), shared quota (`quota.ts`) |
| `src/lib/chat/` | Creator Engine chat: limits and durations (`config.ts`), intent, Gemini client, history/prompts, long scripts, personalization, database |
| `src/components/engine/` | Creator Engine UI pieces (sidebar, niche switcher, limit modals, duration picker, script card, avatars) |
| `src/components/help/`, `src/lib/help/` | Help Center, first-time tour, help content (`articles.ts`, keep it true) |
| `src/components/feedback/` | Feedback window (opened from anywhere with `openFeedback()`) |
| `src/components/admin/` | Admin portal panels (Overview, Curators, Announcements, Learning, Feedback, Settings, ...) |
| `src/components/profile/` | Profile photo + cropper, personalization card, consent card, script history |
| `src/lib/payments/` | Paused payments; `flag.ts` is the single switch |
| `src/lib/analysis/` | "Why this worked" engine and cache (`callGemini`: per-model time cap, next model on timeout) |
| `src/components/creators/` | Video window, YouTube player (`YouTubePlayer.tsx`), "Why this worked" window |
| `src/components/ui/useDismiss.ts` | Escape + phone Back + scroll lock for full-screen windows (stack-aware) |
| `src/lib/search/` | Topic search; `niche-query.ts` builds niche-anchored queries and filters results (no imports, tested directly) |
| `src/lib/payments/` | Fapshi, plans, the `PAYMENTS_ENABLED` flag |
| `src/lib/training/rules.ts` + `training-rules/` | per-niche script rules read at runtime (shipped via `outputFileTracingIncludes`) |
| `supabase/migrations/` | SQL the owner pastes into the Supabase SQL Editor |
| `tests/` | requirement and security tests |

## Rules of the codebase
- UI follows `CLAUDE.md` (tokens and primitives only; no gradients, glows, emoji, purple).
- Roles are never read from `user_metadata`; staff APIs use `requireRole`.
- Schema changes are new files in `supabase/migrations/`, additive and safe to run more than once.
- Every change is logged in `CHANGES.md`.

## How work is done here (2026-12)

- Work happens on a local branch (`open-platform-updates`); **nothing is pushed or deployed without the owner's
  approval**. Commits carry only the owner as author (no AI attribution lines).
- Work is split into phases. Each phase: build → tests + build → preview link → owner tests on phones → fixes →
  owner approves → recorded in `CHANGES.md`.
- Database changes are new files in `supabase/migrations/`; the owner pastes them into the Supabase SQL Editor (no
  service key on the developer PC). Code must keep working when a migration is not applied yet (degrade gracefully).
- After any user-visible change: update `src/lib/help/articles.ts` (in-app Help) and the User manual; after an admin
  change: the Admin manual. Keep [docs/manuals/README.md](README.md) "Current state" up to date.

## Layout and speed checks (redesign Phase 4)

Both need `npm run build` and `npx next start -p 3100` running, and `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` in
`.env.local` (a test account; the scripts never print them).
- `npm run check:layout`: stress cards at 320, 344, 360, 390, 820, 880, 1440, 1920 and folding; exits 1 on sideways scroll.
- `npm run check:speed`: mid-range phone on Fast 4G; LCP < 2.5 s, CLS < 0.1, tap < 200 ms; exits 1 when missed.
Set `BASE_URL` to check another address.

## Manual screenshots (redesign Phase 5)

`npm run screenshots` retakes `docs/screenshots/` (9 screens x 5 device sizes) with the test account; the account's
name and email are hidden on screen and a picture that still shows them is refused. `ONLY=phone-390,tablet-820` limits
the sizes. See `docs/screenshots/README.md`.
