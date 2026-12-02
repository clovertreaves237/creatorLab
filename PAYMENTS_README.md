# Payments (paused)

Paid plans (Fapshi: MTN Mobile Money / Orange Money, Creator and Agency & Academy plans) are **paused**.
Nothing was deleted. Everything sits behind one switch:

```
PAYMENTS_ENABLED=true   # payments on
(unset or anything else) # payments paused (current default)
```

The value is copied into `NEXT_PUBLIC_PAYMENTS_ENABLED` at **build time** (`next.config.ts`), so server and browser
always agree. Changing it needs a rebuild / redeploy. The single helper is `paymentsEnabled()` in
`src/lib/payments/flag.ts`.

## What happens while paused

- Every user, new or existing, sees **every** outlier card, video, "Why this worked" analysis and pen-icon draft in
  every niche. This is enforced on the server (see the table below), not only hidden in the UI.
- Script writing has one **fair-use limit** for everyone: `open_daily_script_limit` in `app_settings`
  (default 20 a day, reset at 00:00 UTC, 0 = no limit, admins unlimited). Admins change it in
  Admin portal → Settings → "Daily script limit per user". Code: `src/lib/scripts/limits.ts`.
- No pricing, Subscribe/Upgrade buttons, plan badge, "Plan & Billing" link, locked cards, upgrade popup,
  countdown or "free script" wording is shown anywhere.
- `/billing`, `/billing/checkout`, `/billing/return` redirect to `/niches` (`src/middleware.ts`).
- `/api/billing`, `/api/entitlement`, `/api/plans`, `/api/payments/checkout`, `/api/payments/status` answer **404**
  and run no payment code (`src/lib/payments/guard.ts`).
- **`/api/payments/webhook` stays on on purpose**: if someone started a payment before the pause and Fapshi confirms
  it later, it is still recorded and the plan granted. It only acts on payments that already exist in the `payments`
  table; no new checkout can be created while paused.
- No call to Fapshi is made on any user path (`settlePendingPayments` only runs from `/api/billing` and the paid
  branch of script generation, both off).
- Terms and Privacy hide the Fapshi / CreatorLab Pro sections (Terms shows a short "Usage limits" section instead).
  Privacy still mentions that payment records from past purchases are kept, because they are.

## Where payment lives

| Part | Location |
|---|---|
| Switch | `src/lib/payments/flag.ts`, `next.config.ts` (`env`), `src/lib/payments/guard.ts` (404 for API routes) |
| Pure logic (plans, prices, free allowance, reconciliation) | `src/lib/payments/logic.ts` |
| Server (plan lookup, allowance, settle, atomic slot) | `src/lib/payments/server.ts` |
| Fapshi API client | `src/lib/payments/fapshi.ts` |
| API routes | `src/app/api/payments/{checkout,status,webhook}`, `src/app/api/billing`, `src/app/api/entitlement`, `src/app/api/plans` |
| Pages | `src/app/(main)/billing/{page,checkout/page,return/page}.tsx` |
| UI components | `src/components/billing/*` (UpgradeModal, PlanCards, PaymentMarks, LiveCountdown, useEntitlement, useCheckout) |
| Database | `payments`, `subscriptions` tables; `grant_pro_for_payment()`; price/limit rows in `app_settings` (migrations `20261128000001`, `20261129000001`, `20261130000001`) |
| Env (server only) | `FAPSHI_API_USER`, `FAPSHI_API_KEY`, `FAPSHI_BASE_URL`, `FAPSHI_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` |

### Places gated by the flag (payment logic outside the payment folders)

| File | Paid behaviour (flag on) | Paused behaviour (flag off) |
|---|---|---|
| `src/app/api/outliers/route.ts` | free plan gets the #1 card per platform, rest are placeholders | all cards, no plan lookup |
| `src/lib/analysis/insight-server.ts` `canUseVideo()` | free plan: only the #1 creator's videos | always true |
| `src/app/api/video-analysis/route.ts`, `src/app/api/video-draft/route.ts` | 403 "Subscribe to…" for locked videos | no plan check |
| `src/app/api/profile/route.ts` | free plan: 1 recommended video + `lockedTopics` count | all recommended videos |
| `src/app/api/scripts/generate/route.ts` | free 1 / 24h, Creator / Agency daily caps, settles pending payments | fair-use daily limit (`limits.ts`) |
| `src/app/api/sound/compose/route.ts` | hourly sound limit per plan | 20 an hour for everyone |
| `src/app/api/me/route.ts` | returns the plan | returns `plan: "open"` |
| `src/app/api/admin/settings` + `src/components/admin/AdminPanels.tsx` | price editor, `daily_script_limit` | "Payments paused" note, edits `open_daily_script_limit` |
| `src/components/layout/Header.tsx`, `Footer.tsx`, `src/app/page.tsx` | Subscribe button, plan badge, Plan & Billing link, pricing section | hidden |
| `src/app/(main)/creators/page.tsx`, `script-generator/page.tsx`, `profile/page.tsx` | locked cards, upgrade popup, plan line, countdown, lock notice | hidden, no `/api/billing` request |
| `src/app/terms/page.tsx`, `src/app/privacy/page.tsx` | Pro / Fapshi sections | hidden |
| `src/middleware.ts` | `/billing*` reachable | `/billing*` → `/niches` |

Unused, not wired anywhere (left untouched): `src/components/landing/FaqSection.tsx` and
`src/components/landing/TestimonialsSection.tsx` contain old subscription / testimonial copy. Delete or rewrite them
before ever importing them.

## Re-enabling payments

1. Check prices and limits in Admin portal → Settings (they reappear once the flag is on). The saved values were kept.
2. Make sure these are set on Vercel (Production) and in `.env.local`: `FAPSHI_API_USER`, `FAPSHI_API_KEY`,
   `FAPSHI_BASE_URL` (live: `https://live.fapshi.com`, sandbox: `https://sandbox.fapshi.com`),
   `FAPSHI_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`.
3. In the Fapshi dashboard, point the webhook to `https://<your-domain>/api/payments/webhook` with the same secret.
4. Set `PAYMENTS_ENABLED=true` on Vercel and in `.env.local`, then **redeploy** (build-time value).
5. Smoke test in sandbox first (`FAK_TEST_` key): a new free user sees the #1 card per platform and locked placeholders,
   `/billing` opens, a test checkout completes and unlocks everything, the Creator Engine shows the plan line.
6. Run `npm test` (tests in `tests/payments*.test.mjs` and `tests/plans-flow.test.mjs`).
7. Decide what to do with the fair-use setting `open_daily_script_limit`: it is ignored while payments are on
   (paid plans use `free_scripts_per_day`, `daily_script_limit`, `plan_agency_daily_scripts`).

Users who were granted a plan before the pause keep their `subscriptions` end dates; while paused those dates keep
running out normally. If you want to give them back the paused time, extend `pro_until` / `agency_until` in SQL.
