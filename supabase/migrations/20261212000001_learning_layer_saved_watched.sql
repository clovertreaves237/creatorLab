-- =====================================================================================
-- CreatorLab migration 19: the learning layer, saved videos, watched videos (redesign Phase 2). Additive only.
-- Nothing existing is changed or moved: no video changes niche, no stored value is rewritten.
--
-- 1. videos.curator_note  "Why it's here": one line written by a curator (max 160 characters). Empty = not shown.
-- 2. videos.track         the learning track a curator puts the video in: hook, storytelling, retention, offers,
--                         editing. Empty = in no track (the video still shows; it just is not part of a track).
--    Curators already have write access to videos ("Curators manage videos"), so no new rule is needed.
-- 3. saved_videos         a user's saved videos (Save button, Saved filter). Owner only.
-- 4. watched_videos       the first time a user opened a video (watched state, track progress). Owner only.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- Safe to run more than once. The last SELECT should show four "true".
-- =====================================================================================

alter table public.videos add column if not exists curator_note text;
alter table public.videos add column if not exists track text;
do $$ begin
  alter table public.videos add constraint videos_curator_note_length check (curator_note is null or char_length(curator_note) <= 160);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.videos add constraint videos_track_known check (track is null or track in ('hook', 'storytelling', 'retention', 'offers', 'editing'));
exception when duplicate_object then null; end $$;

create table if not exists public.saved_videos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id text not null references public.videos(video_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
create index if not exists saved_videos_user_created on public.saved_videos (user_id, created_at desc);
alter table public.saved_videos enable row level security;
drop policy if exists "Users manage own saved videos" on public.saved_videos;
create policy "Users manage own saved videos" on public.saved_videos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.saved_videos to authenticated;
revoke all on public.saved_videos from anon;

create table if not exists public.watched_videos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id text not null references public.videos(video_id) on delete cascade,
  first_watched_at timestamptz not null default now(),
  primary key (user_id, video_id)
);
alter table public.watched_videos enable row level security;
drop policy if exists "Users manage own watched videos" on public.watched_videos;
create policy "Users manage own watched videos" on public.watched_videos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.watched_videos to authenticated;
revoke all on public.watched_videos from anon;

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'videos' and column_name = 'curator_note') as note_ready,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'videos' and column_name = 'track') as track_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'saved_videos') as saved_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'watched_videos') as watched_ready;
