# Project history: past and current state

Who this is for: new developers and analysts who need to know how CreatorLab got here, and stakeholders who want the
timeline. Detailed per-change notes are in `CHANGES.md`; this is the narrative.

## In one paragraph

CreatorLab started as a CIMFEST 48-hour hackathon project (Creator Commerce track): curated "outlier" videos per niche,
a "Why this worked" analysis, and a 120-second script generator. Between 23 and 27 November 2026 it gained roles, a
secret admin portal, curators, payments (Fapshi mobile money), locked content for free users, security hardening and
performance work, and went live on Vercel. On 2 December 2026 the owner started the **open-platform update**: pause
payments and open everything, turn the script generator into a chat that remembers, add profiles and personalization,
learn safely from usage, add a Help Center and feedback, and (next) update notifications. That work is on a local
branch, tested through a private preview link, and has not been deployed yet.

## Timeline

| Date | What happened | Where to look |
|---|---|---|
| 2026-11-23 | Initial commit (hackathon build): niches, curated creators, outlier cards, 120 s script generator (Gemini), Supabase auth | `README.md` (old), SRS v1.0 |
| 2026-11-25 | First deploy to Vercel; Next.js 15.5.29 (security fix); sign-in redirects fixed | git log `main` |
| 2026-11-25 | Roles from the database only, super admin, secret admin portal path, curator invitations, notifications, onboarding, activity tracking | SRS addendum A-F, migration `20261125000001` |
| 2026-11-25 to 27 | Payments: Fapshi sandbox, free plan (1 script/day), Creator (5,000 XAF) and Agency & Academy (50,000 XAF) plans, webhook, billing pages; outliers locked for free users on the server | migrations 5-7, `TESTING.md` |
| 2026-11-25 to 27 | OWASP Top 10:2025 self-review and fixes; three live niches + personalization; background sound; themes; private script history; profile pictures | `docs/security/owasp-2025-review.md`, SRS addendum H-L |
| 2026-11-27 | Faster outlier feed (paging, cache); "video insights" work checkpointed (`5e9116d`, its 6 tests still fail) | git log |
| **2026-12-02** | **Open-platform update** starts on branch `open-platform-updates` (audit, 6-phase plan, owner decisions recorded in `CHANGES.md`) | `CHANGES.md` |
| 2026-12-02 | **Phase 1 approved:** payments paused behind `PAYMENTS_ENABLED`, every video open to everyone, fair-use limit 20 scripts/day (admin-editable) | `PAYMENTS_README.md` |
| 2026-12-02 | Manuals written (user, admin, curator + 6 technical) | `docs/manuals/` |
| 2026-12-02 | **Phase 2 approved:** Creator Engine becomes a chat with memory, intent detection, any length (15 s - 30 min), sidebar per niche, niche switcher, chat limit with summary hand-over, photo/initials per message; migration 10 applied | `src/lib/chat/`, `CHANGES.md` |
| 2026-12-02 | Phone fixes: screen height, word-start suggestions, scroll lock, compact length button, theme panel | `CHANGES.md` Phase 2 fixes |
| 2026-12-02 | **Phase 3 approved:** profile photo crop/resize, personalization (audience, content style), photo in navbar; migration 11 applied | `CHANGES.md` Phase 3 |
| 2026-12-02 | Preview fixes: "TEST" label, testers landing on the live site (Supabase redirect URL added), sign-in ending on "localhost" | `CHANGES.md` Phase 3 fixes |
| 2026-12-02 | **Phase 4 approved:** consent opt-in, thumbs and copied signals, anonymized review queue + curated library, weekly job, admin Learning tab, retrieval at generation; migration 12 applied | `CHANGES.md` Phase 4 |
| 2026-12-02 | Phone fixes: notifications panel, header width, opaque header; replies survive dropped connections | `CHANGES.md` Phase 4 fixes |
| 2026-12-02 | **Phase 5 built:** Help Center, first-time tour, feedback (send, was this helpful, what went wrong), admin Feedback tab; migration 13 applied; awaiting approval | `CHANGES.md` Phase 5 |
| 2026-12-02 | **Phase 5 approved**; documentation set for developers, analysts and stakeholders | `docs/manuals/README.md` |
| 2026-12-02 | **Phase 6 built:** "What's new" announcements (bell, /whats-new, read/unread), optional web push, admin Announcements tab; **accent colour palette** in theme settings; migration 14 applied 2026-12-03 | `CHANGES.md` Phase 6 |
| 2026-12-03 | **Phase 6 approved**: all six phases of the open-platform update done; owner keeps developing before release | `CHANGES.md` |
| 2026-12-03 | The 6 old failing "Why this worked" tests rewritten for the current design: 210 / 210 pass | `CHANGES.md` ongoing development |
| 2026-12-03 | Migration 15 applied (atomic daily script limit; "Why this worked" cache, which fills once the service key is set); ESLint set up; phone-width sweep | `CHANGES.md` ongoing development |
| 2026-12-03 | **English / French language switch** across the user site (about 930 sentences), AI replies in the chosen language; outdated "120 seconds" and privacy copy corrected | `CHANGES.md` |
| 2026-12-03 | **Managed FAQ**: landing page and Help Center answers managed in Admin > FAQ (English/French, check dates), migration 16 | `CHANGES.md` |
| 2026-12-03 | **AI address and models** changeable in Admin > AI model & key (tested before saving; address super admin only), migration 17 | `CHANGES.md` |
| 2026-12-03 | Header panels (bell, colour palette, menu, account) close every way: X, tap outside, Escape, page change | `CHANGES.md` |
| 2026-12-05 | Header panels become floating cards that drop down from the top (owner: not full width, not at the bottom) | `CHANGES.md` |
| 2026-12-05 | **Released**: `main` pushed (55 commits), Vercel live, smoke-tested | `CHANGES.md` release entry |
| 2026-12-05 | Videos play on CreatorLab (YouTube player with a notice for the 2 channels that block other sites); X, tap outside, Escape, Back close a video; "Why this worked" / pen icon no longer fail on a rejected service key or a model that hangs; Creator Engine search anchored to the niche; admin server-key status | `CHANGES.md` |
| 2026-12-29 | **Comments and sharing**: tagged comments on every curated video (Hook, Structure, Idea I'll try, Question; niche members post, reports, curator/admin hide, Admin > Comments), Share button that opens the exact video on CreatorLab; migration 18 (to apply) | `CHANGES.md` |
| 2026-12-29 | **UI redesign** (released 2026-12-29, `main`): audit; Phase 0 design system; Phase 1 pick-once niche flow; Phase 2 video-first feed, Watch mode, saved / watched, curator notes and tracks (migration 19); Phase 3 public share links with previews, WhatsApp, replies and edits (migration 20); Phase 4 tablet / Fold layouts, Data Saver, faster feed; owner review: app tab bar, one niche switcher, period switch removed; Phase 5 docs, screenshots, What's new draft. Migrations 18-20 applied on live | `CHANGES.md` |
| later | Re-enable payments when the owner decides | Deployment runbook, `PAYMENTS_README.md` |

## Key decisions (and why)

| Decision | Why | Recorded |
|---|---|---|
| Pause payments, do not delete them | Growth first; payments return later with one switch | `CHANGES.md` decision table, `PAYMENTS_README.md` |
| 20 scripts per user per day while free | Protects the Gemini quota/cost; editable in the admin portal | decision 1 |
| Store chats and scripts (relaxes SRS FR-33 "zero storage of notes") | Needed for chat memory and the learning loop; privacy policy updated, users can delete | decision 2 |
| One live database, additive migrations only | No separate dev database; the live site must keep working while the update is built | decision 5 |
| No default niche; niche follows the user's choice | Personalization over a fixed default | decision 6 |
| Preview through a Cloudflare tunnel, push only when all is fine | Test on phones and with friends without deploying | decision 7 + owner instruction |
| Nothing retrains a model; examples need opt-in + admin approval | Safety, privacy and quality control | Phase 4 |

## Requirements that changed from the SRS

| SRS item | Original | Now |
|---|---|---|
| FR-31 | Scripts capped at 120 seconds | 15 seconds to 30 minutes; long scripts written in sections |
| FR-33 | Zero storage of user notes | Chats stored for the user only, deletable, used for improvement only with opt-in |
| Plans / free limit (addendum) | Free: 1 script per 24 h; paid plans | Paused: everyone 20 per day (admin setting) |
| Outlier locking (addendum) | Free users see the #1 card per platform | Everyone sees every card |

Full requirement status for analysts: [Analyst guide](analyst-guide.md#requirement-status).

## Open items

| Item | Impact | Suggested action |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` not set locally, possibly wrong on Vercel | Reads fall back to the user's own access (feed, profile, "Why this worked" since 2026-12-05); the "Why this worked" cache stays empty; payments need it when re-enabled | Admin → Overview shows whether it works and how to fix it |
| `gemini-flash-latest` (default "Why this worked" model) stopped answering on 2026-12-05 | Each new analysis waits 14 s before a faster model takes over | Admin → AI model & key: set the "Why this worked" model to one that answers (Test connection shows which) |
| 2 YouTube videos only play on YouTube (`VBoRLJimVzc`, `KhFlD54nQrY`) | Users see a notice and an "Open on YouTube" button instead of the player | Curators may replace them |
| Old `README.md` / unused landing components with old copy | Confusing for newcomers | Root README rewritten (2026-12-02); `FaqSection.tsx` / `TestimonialsSection.tsx` still unused |
