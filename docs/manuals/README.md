# CreatorLab documentation

Start here. This page tells you **what to read for your role**, and gives the current state of the product at a glance.
Last updated: 2026-12-29 (UI redesign, phases 0-5, on the local branch `ui-redesign`, not yet pushed).

## Current state at a glance

| Area | State (2026-12-05) |
|---|---|
| Live site | https://creator-lab-beta.vercel.app, deployed from GitHub `main` (Vercel). **Runs the open-platform update** (released 2026-12-05): all six phases, language switch, managed FAQ, AI settings, header panel and video fixes. |
| Work in progress | **UI redesign** on the local branch `ui-redesign` (design system, niche flow, feed and Watch mode, sharing and comments, devices and speed, screenshots). Not pushed: waits for the owner's approval. Screenshots of every screen at five device sizes: `docs/screenshots/`. Draft "What's new" entry: `docs/whats-new-redesign-draft.md`. Preview through a Cloudflare tunnel (see Developer setup). |
| Database | One Supabase project (live). The update's migrations 10 to 15 are applied to it (additive, the live site keeps working); 16 (FAQ) applied 2026-12-03; 17 (AI settings) applied 2026-12-03. **18 (video comments, 2026-12-29) not yet applied**: until the owner pastes it, the video window says "Comments are being set up" and sharing works. |
| Payments | Paused behind `PAYMENTS_ENABLED` (off). Code, tables and records kept. See `PAYMENTS_README.md`. |
| Phases | 1 payments paused ✓ · 2 Creator Engine chat ✓ · 3 profile & personalization ✓ · 4 learning from usage ✓ · 5 Help Center & feedback ✓ · 6 update notifications + accent colours ✓ |
| Known gaps | The server database key on Vercel may be wrong: Admin portal → Overview shows "Server database key: working" or how to fix it. Until it works, "Why this worked" is generated each time (not saved). Phone notifications need the push keys on Vercel (Overview says which are missing). Two YouTube videos can only play on YouTube itself. Details: [Project history](project-history.md#open-items). |

## What to read

| You are... | Read, in this order |
|---|---|
| **Stakeholder** (owner, partner, investor, school) | [Stakeholder summary](stakeholder-summary.md) → [Project history](project-history.md) (timeline only) |
| **System analyst** | [System overview](system-overview.md) → [Analyst guide](analyst-guide.md) (metrics, data, requirement status, reporting) → [Database reference](database-reference.md) |
| **New developer** | [Developer setup](developer-setup.md) → [System overview](system-overview.md) → [Project history](project-history.md) → [Database reference](database-reference.md) → [Release checklist](release-checklist.md) → `CHANGES.md` |
| **Whoever deploys** | [Deployment runbook](deployment-runbook.md) → [Release checklist](release-checklist.md) → `PAYMENTS_README.md` |
| **Admin** | Admin manual (shared doc) → [Incident and support playbook](incident-playbook.md) |
| **Curator** | Curator manual (shared doc) |
| **User** | User manual (shared doc); in the app: **Help** in the menu |
| **Privacy / compliance** | [Privacy and data handling](privacy-data-handling.md) → `src/app/privacy/page.tsx` (public policy) |

## All documents

| Document | What it answers | Where |
|---|---|---|
| Stakeholder summary | What CreatorLab does now, what changed and why, decisions, risks, what is needed | [stakeholder-summary.md](stakeholder-summary.md) |
| Project history | Past and present: timeline, every phase, decisions, open items | [project-history.md](project-history.md) |
| System overview | How it fits together: architecture, features and their status, roles, data flows, settings | [system-overview.md](system-overview.md) |
| Analyst guide | Where every number comes from, definitions, ready SQL, requirement status (SRS), how to report | [analyst-guide.md](analyst-guide.md) |
| Developer setup | Run it, test it, preview it on a phone, conventions | [developer-setup.md](developer-setup.md) |
| Database reference | Every table, migration and who can read/write what; which migrations are on live | [database-reference.md](database-reference.md) |
| Deployment runbook | Deploy, roll back, migrations, scheduled jobs, routine admin work | [deployment-runbook.md](deployment-runbook.md) |
| Release checklist | What to test before asking for approval or deploying (per phase) | [release-checklist.md](release-checklist.md) |
| Incident and support playbook | Outages, user questions, the feedback inbox | [incident-playbook.md](incident-playbook.md) |
| Privacy and data handling | What is stored, for how long, consent, deletion requests | [privacy-data-handling.md](privacy-data-handling.md) |
| Change log | Every change and decision, newest phase first, with commits and test results | `CHANGES.md` (repo root) |
| Payments (paused) | Where payment lives, how to switch it back on | `PAYMENTS_README.md` (repo root) |
| User manual | How to use CreatorLab | Shared doc: https://claude.ai/artifact/VVonPLiY1cgHWkbQMh1Px4 |
| Admin manual | The admin portal, tab by tab | Shared doc: https://claude.ai/artifact/Y4UBiZ4ncQGwMYVszchtrj |
| Curator manual | Adding creators and videos | Shared doc: https://claude.ai/artifact/M5Abt1Krzm1XU3zRak6TcA |
| Original requirements | SRS v1.0 and the 25-27 Nov addendum | `CreatorLab_SRS.docx`, `docs/SRS-addendum-2026-11-25.md` |
| Security review | OWASP Top 10:2025 self-review (Nov 2026) | `docs/security/owasp-2025-review.md` |

## Keeping the docs true (rule for everyone)

1. Every change lands in `CHANGES.md` in the same commit or the next one (what, why, files, tests, decisions).
2. If a change affects what users see, update the in-app Help (`src/lib/help/articles.ts`) and the User manual.
3. If it adds a table, column or function: a new file in `supabase/migrations/` and a row in the Database reference
   (with its "applied on live" status).
4. If it adds an admin tool: the Admin manual and, if routine, the Deployment runbook's routine table.
5. Update "Current state at a glance" above when a phase is approved or deployed.
