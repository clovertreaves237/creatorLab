# Deployment and operations runbook

Live site: https://creator-lab-beta.vercel.app (Vercel, region `dub1`, deploys from GitHub `main`).

## Before any deploy
1. Owner approval for the phase (see `CHANGES.md`).
2. `npx tsc --noEmit`, `npm test`, `npm run build` all pass (known failures listed in `developer-setup.md`).
3. The release checklist (`release-checklist.md`) passed on a phone through the preview tunnel.
4. Every new migration in `supabase/migrations/` is applied **before** the code that needs it goes live
   (migrations are additive, so the old code keeps working after they run).

## Deploy
1. Merge the approved branch into `main` and push. Vercel builds and deploys automatically.
2. Watch the Vercel build log. A failed build leaves the previous version live.
3. Smoke test on the live site: sign in, Creators in each live niche, one "Why this worked", one script.

## Environment variables (Vercel → Project → Settings → Environment Variables)
Same names as `.env.example`. Server secrets never start with `NEXT_PUBLIC_`.
`NEXT_PUBLIC_APP_URL` must be the live address, never `localhost`.
`PAYMENTS_ENABLED` and every `NEXT_PUBLIC_*` value are read at **build time**: change them, then redeploy.
Phase 6 needs `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (secret) and `VAPID_SUBJECT` on Vercel. Use the same
key pair as the preview (`.env.local`): devices that switched on notifications on the test link are tied to that key.
Changing the key pair means everyone has to switch phone notifications on again.

## Applying a migration
1. Supabase Dashboard → SQL Editor → New query.
2. Paste the whole file, Run. Files end with a CHECK query; every value should be `true`.
3. Note the date and file in `CHANGES.md`.

## Rollback
- **Code:** Vercel → Deployments → pick the previous good deployment → "Promote to Production" (instant).
- **Database:** migrations only add things, so old code runs fine on the newer schema. Do not drop tables to roll back.
  If a migration itself is wrong, write a new corrective migration.

## Routine operations
| Task | Where | How often |
|---|---|---|
| Refresh YouTube numbers | Admin portal → YouTube Refresh | weekly, or after adding many videos |
| Review deletion requests | Admin portal → Overview | weekly (accounts removed within 90 days) |
| Check Gemini status | Admin portal → Gemini API & Quotas | when scripts fail |
| Review audit log | Admin portal → Audit Log Viewer | after staff changes |
| Daily script limit | Admin portal → Settings | as needed (default 20) |
| Review examples | Admin portal → Learning | weekly, after the Monday collection |
| Answer feedback | Admin portal → Feedback | a few times a week |
| Check phone notifications | Admin portal → Overview: "Phone notifications: set up", or the missing variable names to add in Vercel | after every change of Vercel variables |
| Check the server database key | Admin portal → Overview: "Server database key: working", or follow the 3 steps shown (Supabase API keys → Vercel `SUPABASE_SERVICE_ROLE_KEY` → Redeploy) | after every change of Vercel variables or Supabase keys |
| Announce new features | Admin portal → Announcements | when a feature ships (not on every deploy) |
| Change the AI model or address | Admin portal → AI model & key → change → **Test and save** (address: super admin; a new provider key goes in GEMINI_API_KEY first) | when Google retires a model or a better one is released |
| Keep the FAQ true | Admin portal → FAQ: edit answers a change makes wrong; "Needs a check" filter, press "Still true" | with every release, and at least every 90 days |

## Re-enabling payments
Follow `PAYMENTS_README.md` → "Re-enabling payments".

## Scheduled jobs
- **Example collector** (Phase 4): a Supabase pg_cron job `creatorlab-collect-examples`, Mondays 03:00 UTC, runs
  `public.collect_improvement_candidates('8 days')`. Check it in Supabase -> Database -> Cron (or
  `select * from cron.job`). If pg_cron is not available, admins press **Collect now** in the admin portal
  (Learning tab). No Vercel cron is used.
