# CreatorLab

Short-form creator intelligence for Cameroon and Africa: curated **outlier videos** per niche, **"Why this worked"**
analyses, and the **Creator Engine**, an AI chat that writes timed scripts of any length.
Started at the CIMFEST 48-Hour Hackathon 2026 (Creator Commerce track); live at https://creator-lab-beta.vercel.app.

> **New here? Read [`docs/manuals/README.md`](docs/manuals/README.md) first.** It lists what to read for your role
> (developer, analyst, stakeholder, admin) and gives the current state of the product at a glance.

## Current state (2026-12-02)

- The live site runs the November version (paid plans, locked cards, one-shot script writer).
- The **open-platform update** (payments paused and everything open, Creator Engine chat, profiles and
  personalization, learning from usage, Help Center and feedback) is on branch `open-platform-updates`,
  **not pushed yet**. Phases 1-4 approved, 5 in testing, 6 (announcements) next.
- Every change and decision: [`CHANGES.md`](CHANGES.md). The story so far: [`docs/manuals/project-history.md`](docs/manuals/project-history.md).

## Quick start (developers)

```bash
npm install
cp .env.example .env.local     # fill in values; never commit .env.local
npm run dev                    # http://localhost:3000
npm test                       # Node test runner (6 known failures, see project history)
npx tsc --noEmit               # type-check
npm run build                  # production build
```

Database: Supabase. Apply every file in `supabase/migrations/` in name order in the Supabase SQL Editor (see
[`docs/manuals/database-reference.md`](docs/manuals/database-reference.md), which also says which ones are on live).
Full setup, phone preview through a Cloudflare tunnel, and conventions: [`docs/manuals/developer-setup.md`](docs/manuals/developer-setup.md).

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind (sketchbook design system, see `CLAUDE.md`) · Supabase
(Postgres, Auth, Storage, row-level security, pg_cron) · Google Gemini · YouTube Data API · Vercel.
Payments (Fapshi mobile money) are paused behind `PAYMENTS_ENABLED`; see [`PAYMENTS_README.md`](PAYMENTS_README.md).

## Rules

- UI: only the sketchbook tokens and primitives in `CLAUDE.md`; check new pages in all three themes and at 360 px.
- Roles come only from `profiles.role`; staff APIs use `requireRole`; staff actions go to `audit_log`.
- Database changes: a new, additive file in `supabase/migrations/`, applied by the owner.
- Log every change in `CHANGES.md`; keep the manuals and the in-app Help true.
- Do not push or deploy without the owner's approval.
