# Database reference

Supabase Postgres with row-level security (RLS) on every table. Roles come only from `profiles.role`
(`user`, `curator`, `admin`, `super_admin`), checked by the SQL helpers `is_curator()`, `is_admin()`,
`is_super_admin()`. The live project is the only database; every migration must be additive and safe to re-run.

## Migrations (apply in this order)

"On the live database" was checked on 2026-12-02 from the app (tables and functions visible through the API) and from
the server log. ✓ = present, ✗ = missing, ? = could not be checked from outside (assumed applied because the features
that need it work). Re-check with the CHECK query at the end of each file.

| File | What it adds | On the live database |
|---|---|---|
| `20261123000001_init_schema_and_auth.sql` | profiles, niches, user_niches, creators, videos, video_snapshots, script_requests, audit_log; base RLS | ✓ |
| `20261125000001_roles_tracking_notifications.sql` | secure roles + super admin, role invitations, onboarding fields, notifications, generated_scripts, activity_events, app_settings | ✓ |
| `20261126000001_thumbnails_and_fake_stats_cleanup.sql` | `thumbnails` storage bucket; removes fake refresh stats | ? |
| `20261126000002_grant_table_access.sql` | grants signed-in users access to the newer tables | ✓ |
| `20261127000001_portal_database.sql` | portal tables and grants, favorite_creators, media_uploads, `profile-media` bucket, avatar/cover/bio | ✓ |
| `20261128000001_payments_subscriptions.sql` | payments, subscriptions, `grant_pro_for_payment()` (dormant while paused) | ✓ |
| `20261129000001_creator_agency_plans.sql` | two paid plans, agency_until, plan prices in app_settings | ? |
| `20261130000001_outlier_lock_atomic_limits.sql` | videos/snapshots readable only on the server; `reserve_script_slot()` / `release_script_slot()` | **✗** (server log: `reserve_script_slot` not found). Do not apply as is; see Project history, Open items |
| `20261201000001_outlier_feed_index.sql` | index for the outlier feed | ? |
| `20261202000001_video_analyses_cache.sql` | video_analyses cache for "Why this worked" | **✗** (table missing; analyses are generated fresh each time). Safe to apply |
| `20261203000001_creator_engine_chats.sql` | chats, chat_messages; generated_scripts.chat_id / input / duration_seconds (Phase 2) | ✓ 2026-12-02 |
| `20261204000001_profile_personalization.sql` | profiles.audience, content_style, personalization_updated_at (Phase 3) | ✓ 2026-12-02 |
| `20261205000001_learning_loop.sql` | consent, script_feedback, curated_examples, anonymizer, collector, review, overview, weekly job (Phase 4) | ✓ 2026-12-02 (pg_cron job on) |
| `20261206000001_help_feedback.sql` | profiles.tour_completed_at, feedback, respond_feedback (Phase 5) | ✓ 2026-12-02 |
| `20261210000001_ai_settings.sql` | `ai_settings()` (read the AI address and models), trigger: only the super admin may set `ai_base_url` | ✓ 2026-12-03 |
| `20261209000001_faqs.sql` | `faqs` (managed FAQ, English + French, placement, check date) + audit trigger; 15 starting answers | ✓ 2026-12-03 |
| `20261208000001_catch_up_atomic_limit_analysis_cache.sql` | catch-up: atomic script limit functions (from 7) + `video_analyses` cache (9); not 7's read lock | ✓ 2026-12-03 |
| `20261207000001_announcements_push.sql` | announcements, push_subscriptions, publish/stats/push functions, profiles.ui_accent (Phase 6) | ✓ 2026-12-03 |
| `20261213000001_comment_replies_edits.sql` | `video_comments.parent_id` (one-level replies), `edited_at`; reply check trigger; `edit_video_comment()`; thread function returns both | **✗ not yet applied** (owner pastes it) |
| `20261212000001_learning_layer_saved_watched.sql` | `videos.curator_note`, `videos.track`; `saved_videos`, `watched_videos` (owner only) | **✗ not yet applied** (owner pastes it; until then notes, tracks and Save stay hidden) |
| `20261211000001_video_comments.sql` | `video_comments`, `video_comment_reports`; `can_comment_on_video()`, `video_comment_thread()`, `video_comment_counts()`, `moderate_video_comment()` (tagged comments on videos) | **✗ not yet applied** (owner pastes it; until then the thread says "Comments are being set up") |

Seed data: `supabase/seed.sql` (niches), `supabase/seed/real_creators_*.sql` (curated creators).

## Tables
| Table | Holds | Who can read / write |
|---|---|---|
| `profiles` | account, role, onboarding answers, personalization (audience, content style), avatar/cover/bio, deletion request date | owner reads/updates own; role changes only via SQL functions |
| `niches`, `user_niches` | the niches; each user's saved niches | everyone reads niches; owner manages own saved niches |
| `creators`, `videos`, `video_snapshots` | curated creators, their videos, numbers over time (snapshots never overwritten) | signed-in users read active creators; videos/snapshots via the server; curators write |
| `video_analyses` | cached "Why this worked" per video | server |
| `script_requests` | one row per script request (no notes); counts the daily limit | owner; users cannot delete |
| `generated_scripts` | saved scripts (+ chat, input and requested length from Phase 2) | owner reads/inserts/deletes own; admins read |
| `chats` | one Creator Engine conversation per row, per niche; counters for the length limit; seed summary when continued | owner only (read, create, rename, delete) |
| `chat_messages` | every message in a chat (user and CreatorLab), with meta (length, words, hint, sections) | owner only; only into their own chats; deleted with the chat |
| `script_feedback` | thumbs up/down and copied per script (one row per user and script) | owner only, own scripts only |
| `curated_examples` | review queue + approved library (anonymized; status pending / approved / rejected) | everyone signed in reads approved; admins read all and review through functions; author columns never readable |
| `feedback` | bug reports, ideas, questions, praise, help-topic votes, script thumbs-down reasons; status and team reply | users send and read their own; admins read all and reply through `respond_feedback` |
| `faqs` | Landing page and Help Center questions and answers (English, optional French), where they show, order, published, last checked | everyone (also signed out) reads published ones; admins add/edit/delete; changes audited by trigger |
| `saved_videos`, `watched_videos` | a user's saved videos; the first time a user opened a video (watched state, track progress) | owner only (read, add, remove) |
| `video_comments` | tagged comments on curated videos (tag hook / structure / try / question, 2-500 characters, hidden_at / hidden_by / hidden_reason) | signed-in users read visible ones (author and staff also see hidden); users who saved the video's niche post their own (staff always); author or staff delete; staff hide/show only through `moderate_video_comment` (audited) |
| `video_comment_reports` | one report per user per comment (reason off_topic / spam / rude / other) | users report others' comments; staff read all, reporters read their own; cleared when staff show a comment again |
| `announcements` | "What's new" entries (title, description, link, audience, reach, push counts) | everyone signed in reads; admins publish through `publish_announcement` |
| `push_subscriptions` | devices that switched on phone notifications (endpoint + keys) | owner adds/reads/removes own; admins get targets only through `announcement_push_targets` |
| `activity_events` | usage events for profile activity | owner; admins read |
| `notifications` | in-app notifications | owner reads, marks read, deletes; inserts via server/SQL functions only |
| `role_invitations` | curator/admin invitations | admins; invitee responds |
| `favorite_creators`, `media_uploads` | favourites; upload records | owner |
| `app_settings` | key/value settings (limits, prices) | admins write |
| `audit_log` | every staff change | admins read |
| `payments`, `subscriptions` | Fapshi payments, plan end dates (kept, dormant) | owner reads own; service role writes |
| `super_admin_emails` | who is super admin | SQL only |

## Settings keys (`app_settings`)
| Key | Meaning | Default |
|---|---|---|
| `open_daily_script_limit` | scripts per user per UTC day while payments are paused (0 = none) | 20 (code default, row created on first save) |
| `daily_script_limit` | Creator plan daily cap (payments on) | 20 |
| `free_scripts_per_day`, `plan_creator_price_xaf`, `plan_agency_price_xaf`, `plan_agency_daily_scripts`, `pro_days` | paid-plan settings (dormant) | 1, 5000, 50000, 150, 30 |

## Storage buckets
`thumbnails` (curator card images) and `profile-media` (avatars and covers, each user writes only their own folder).
