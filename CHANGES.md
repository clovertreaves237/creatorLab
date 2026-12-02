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
| 6 | "Switch niche everywhere" / default niche | No default niche. The niche shown always follows each user's own saved niches and personalization. No `primary_niche` column. |
| 7 | Viewing on a phone without deploying | A Cloudflare quick tunnel to a local production build (works on any network, shareable link). |
| – | Plan approval | 6-phase plan approved; work on `open-platform-updates`, one local commit per phase, owner approves each phase. |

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
