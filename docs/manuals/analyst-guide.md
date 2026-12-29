# Analyst guide: finding the numbers and reporting accurately

Who this is for: system analysts and anyone preparing reports for stakeholders. It says where every number comes
from, what it means, how to get it, what to watch out for, and how each original requirement stands today.

## 1. Where the numbers live

| Need | Quickest place | Exact source (table) |
|---|---|---|
| Scripts written, chats, thumbs up/down, copies, users opted in, examples waiting/approved, scripts by niche | Admin portal → **Learning** (choose 7/30/90/365 days) | `generated_scripts`, `chats`, `chat_messages`, `script_feedback`, `profiles`, `curated_examples` (function `learning_overview`) |
| Feedback counts by status, average 1-5 rating, thumbs-down reasons, least helpful help topics | Admin portal → **Feedback** | `feedback` |
| Users, roles, sign-ups, deletion requests, live activity | Admin portal → **Overview**, **Users & Roles** | `profiles`, `activity_events` |
| Announcement reach and read rate, push sent/failed | Admin portal → **Announcements** (history) | `announcements`, `notifications` (function `announcement_stats`) |
| FAQ freshness (answers not checked for 90 days), helpful votes per FAQ | Admin portal → **FAQ** ("Needs a check"), **Feedback** (least helpful topics) | `faqs.reviewed_at`, `feedback` (kind `article`, ids `faq-<slug>`) |
| Curator work per person | Admin portal → **Curator Activity** | `creators`, `videos`, `audit_log` |
| Who changed what (staff) | Admin portal → **Audit Log Viewer** | `audit_log` |
| Anything else | Supabase → SQL Editor (read-only queries below) | all tables, see [Database reference](database-reference.md) |

Exports: Learning tab → **.jsonl** (anonymized example scripts). For tables, run a query below in the SQL Editor and
use **Export → CSV**.

## 2. Definitions (use these words in reports)

| Term | Exact meaning |
|---|---|
| **User / account** | A row in `profiles` (signed up). **Verified** = email confirmed. |
| **Active user (period)** | A user with at least one `activity_events` row in the period. Page views count. |
| **Script** | A finished script saved in `generated_scripts` (Creator Engine chat or the old one-shot writer). Partial or failed scripts are not saved. |
| **Script request** | A row in `script_requests`, recorded when a script is started; it counts toward the daily limit. Failed ones are released. |
| **Chat** | A Creator Engine conversation (`chats`), one niche each. **Message** = one row in `chat_messages` (user or CreatorLab). |
| **Conversation reply** | A CreatorLab message of kind `chat` (advice/ideas, no timed script). **Clarifying question** = kind `clarify`. |
| **Thumbs up / down** | `script_feedback.rating` = 1 / -1 on the user's own script. **Copied** = the user copied the script at least once. |
| **Opted in** | `profiles.improvement_opt_in = true` ("Help improve CreatorLab"). |
| **Example** | A row in `curated_examples`: `pending` (waiting for review), `approved` (used as style reference), `rejected`. Always anonymized; author never readable. |
| **Feedback item** | A row in `feedback`: kinds `bug`, `idea`, `question`, `praise` (sent by users), `article` (Was this helpful?), `script` (What went wrong?). |
| **Day** | UTC calendar day (00:00 UTC = 01:00 in Cameroon). The daily script limit uses UTC days too. |

## 3. Ready-made queries (read-only)

Run in Supabase → SQL Editor. They only read. Change the interval as needed.

```sql
-- Scripts per day and niche (last 30 days)
select date_trunc('day', created_at)::date as day, niche_id, count(*) as scripts
from public.generated_scripts
where created_at >= now() - interval '30 days'
group by 1, 2 order by 1 desc, 2;

-- Active users per week (any tracked activity)
select date_trunc('week', created_at)::date as week, count(distinct user_id) as active_users
from public.activity_events
where created_at >= now() - interval '90 days'
group by 1 order by 1 desc;

-- New sign-ups per week, and how many finished setup
select date_trunc('week', created_at)::date as week,
       count(*) as signups,
       count(*) filter (where onboarding_completed_at is not null) as finished_setup
from public.profiles group by 1 order by 1 desc;

-- Creator Engine: replies by kind (script / conversation / clarifying question / error), last 30 days
select kind, count(*) from public.chat_messages
where role = 'assistant' and created_at >= now() - interval '30 days'
group by 1 order by 2 desc;

-- Script lengths requested (Creator Engine), last 30 days
select case when duration_seconds <= 60 then '≤ 1 min' when duration_seconds <= 180 then '1-3 min'
            when duration_seconds <= 600 then '3-10 min' else '> 10 min' end as length, count(*)
from public.generated_scripts
where created_at >= now() - interval '30 days' and duration_seconds is not null
group by 1 order by 2 desc;

-- Script quality signals
select count(*) filter (where rating = 1) as thumbs_up,
       count(*) filter (where rating = -1) as thumbs_down,
       count(*) filter (where copied) as copied
from public.script_feedback where updated_at >= now() - interval '30 days';

-- Opt-in rate
select count(*) filter (where improvement_opt_in) as opted_in, count(*) as users,
       round(100.0 * count(*) filter (where improvement_opt_in) / nullif(count(*), 0), 1) as percent
from public.profiles;

-- Feedback: open items by kind, and average rating
select kind, status, count(*) from public.feedback where kind in ('bug','idea','question','praise') group by 1, 2 order by 1, 2;
select round(avg(rating), 2) as average_rating, count(rating) as ratings from public.feedback where rating is not null;

-- Help topics people found least helpful
select context->>'article' as topic,
       count(*) filter (where (context->>'helpful')::boolean) as yes,
       count(*) filter (where not (context->>'helpful')::boolean) as no
from public.feedback where kind = 'article' group by 1 order by no desc;

-- Why scripts got a thumbs down
select reason, count(*) from public.feedback, jsonb_array_elements_text(context->'reasons') as reason
where kind = 'script' group by 1 order by 2 desc;

-- Announcements: reach and read rate
select a.title, a.published_at::date, a.notified,
       (select count(*) from public.notifications n where n.type = 'announcement'
          and n.data->>'announcement_id' = a.id::text and n.read_at is not null) as read,
       a.push_sent, a.push_failed
from public.announcements a order by a.published_at desc;

-- Devices with phone notifications on
select count(*) as devices, count(distinct user_id) as users from public.push_subscriptions;

-- Video comments: per tag and per niche, last 30 days (needs migration 18)
select cr.niche_id, c.tag, count(*) as comments, count(distinct c.user_id) as people
from public.video_comments c join public.videos v on v.video_id = c.video_id join public.creators cr on cr.id = v.creator_id
where c.created_at > now() - interval '30 days' and c.hidden_at is null group by 1, 2 order by 1, 3 desc;

-- Shares (activity events; via = share_menu or copy_link)
select metadata->>'via' as via, count(*) from public.activity_events where event_type = 'video_shared' group by 1;

-- Niche popularity (saved niches)
select niche_id, count(*) as users from public.user_niches group by 1 order by 2 desc;
```

## 4. Caveats (read before reporting)

1. **Deleted data disappears from counts.** Users can delete chats, scripts and accounts; deleting a chat removes its
   messages. Historical totals can go down. For trends, report "scripts written" from `script_requests`
   (users cannot delete those) rather than `generated_scripts`.
2. **The live site and the update are different software** until the update is deployed. Today live users still
   see payments and the old script writer; only testers use the new Creator Engine on the preview link. Numbers from
   `chats`, `chat_messages`, `script_feedback`, `curated_examples` and `feedback` are therefore **tester data** until
   deployment (2026-12-02).
3. **Same database:** preview and live write to the same tables. Tag tester accounts if you need to exclude them.
4. **Timezone:** all timestamps are UTC.
5. **Activity events are best effort:** tracking never blocks the app, so a few events can be missing.
6. **Anonymized examples** only replace the author's own name, emails and phone numbers; other names may remain until
   an admin edits them.
7. **Admins and curators** have different script limits (admins none, curators 20/day); exclude staff when measuring
   typical users (`profiles.role = 'user'`).
8. **Payments:** `payments` and `subscriptions` hold records from before the pause only.

## 5. Requirement status

Source of requirements: `CreatorLab_SRS.docx` (v1.0) and `docs/SRS-addendum-2026-11-25.md`. Status below is from
the code and the automated tests (`tests/`, 210 tests, all pass as of 2026-12-03).

| Area (SRS) | Status now | Notes |
|---|---|---|
| FR-1 to FR-5 accounts, verification, deletion (90 days) | Met | Unchanged |
| FR-6, FR-7 admin portal on a secret path, roles from the database | Met | Learning and Feedback tabs added |
| FR-8 to FR-20 niches, creators, ranking, platforms | Met, **changed** | Outlier locking for free users removed (everyone sees all) |
| FR-21 to FR-27 topic search (7 days) | Met | Uses the YouTube Data API |
| FR-28 to FR-30 notes ≤ 5,000 chars, niche rules, inputs | Met | Inputs now also include the chat, profile and approved examples |
| FR-31 120 s cap | **Changed** | 15 s to 30 min (owner decision) |
| FR-32 timing marks | Met | Long scripts get exact marks from the plan |
| FR-33 zero storage of notes | **Changed** | Chats stored for the user, deletable, opt-in for improvement (owner decision 2) |
| FR-34 to FR-37 edit/copy, request log, retry, rules only | Met | Thumbs, copied, hint added |
| FR-38 to FR-43 Why this worked | Met, **changed** | Only the video id is sent; YouTube read by public URL, others metadata-only and labeled; honest evidence note replaces the fixed FR-42 sentence; cache table not applied on live |
| FR-44 to FR-52 curators, admin, audit | Met | Feedback replies and example reviews are audited too |
| FR-53 to FR-55 privacy notices | Met, **updated** | Chats, opt-in and paused payments reflected |
| FR-100 to FR-104 background sound | Met | Unchanged |
| Plans and payments (addendum) | **Paused** | `PAYMENTS_README.md` |
| Owner's update brief, Phases 1-6 | All 6 approved (2026-12-03); not yet released | see `CHANGES.md` |

## 6. Report template (for stakeholders)

1. **Period and scope:** dates (UTC); live site or test link; staff excluded or not.
2. **Headline numbers:** sign-ups, active users, scripts written, chats, average rating.
3. **Quality:** thumbs up vs down, copied, top thumbs-down reasons, least helpful help topics.
4. **Learning loop:** users opted in, examples waiting / approved.
5. **Feedback:** new bugs, ideas, questions; how many resolved.
6. **Changes in the period:** from `CHANGES.md`.
7. **Caveats:** from section 4 that apply.
