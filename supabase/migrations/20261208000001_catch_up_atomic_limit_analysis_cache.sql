-- =====================================================================================
-- CreatorLab migration 15: catch-up for two older migrations that were never applied on the live database.
-- Additive only. Safe to run more than once. Works for the live site (old code) and the update.
--
-- 1. Atomic script limit (the function part of migration 7, 20261130000001):
--    reserve_script_slot() counts today's requests and records the new one in one locked step, so two tabs or
--    phones sending at the same moment cannot both pass the daily limit. release_script_slot() gives the slot back
--    when a script fails. The app already calls these functions and falls back to a weaker check while they are
--    missing; nothing else changes.
--    NOT included on purpose: migration 7's part that stops the browser reading videos/creators directly. The
--    outlier feed still needs those reads while SUPABASE_SERVICE_ROLE_KEY is not set.
-- 2. "Why this worked" cache (migration 9, 20261202000001): one saved analysis per video, served instantly instead
--    of asking Gemini every time. Only the server with the service key writes it; until SUPABASE_SERVICE_ROLE_KEY is
--    set (locally and on Vercel) the app keeps generating every time, exactly as today.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- ("Destructive operations" warning = "drop policy if exists" and "revoke" on these new objects only.)
-- =====================================================================================

-- 1. ATOMIC SCRIPT LIMIT
create or replace function public.reserve_script_slot(p_niche text, p_topic text, p_limit integer, p_since timestamptz)
returns table (allowed boolean, used integer, request_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  n integer;
  rid uuid;
begin
  if uid is null then
    raise exception 'Please sign in.';
  end if;
  -- one decision at a time per user
  perform pg_advisory_xact_lock(hashtextextended('script_slot:' || uid::text, 0));
  select count(*) into n from public.script_requests where user_id = uid and created_at > p_since;
  if p_limit > 0 and n >= p_limit then
    return query select false, n, null::uuid;
    return;
  end if;
  insert into public.script_requests (user_id, niche_id, topic)
  values (uid, p_niche, left(coalesce(p_topic, ''), 300))
  returning id into rid;
  return query select true, n + 1, rid;
end;
$$;

-- Gives the slot back when generation failed (own request, only within 15 minutes)
create or replace function public.release_script_slot(p_request_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.script_requests
   where id = p_request_id and user_id = auth.uid() and created_at > now() - interval '15 minutes';
$$;

revoke all on function public.reserve_script_slot(text, text, integer, timestamptz) from public, anon;
revoke all on function public.release_script_slot(uuid) from public, anon;
grant execute on function public.reserve_script_slot(text, text, integer, timestamptz) to authenticated;
grant execute on function public.release_script_slot(uuid) to authenticated;
create index if not exists script_requests_user_created on public.script_requests (user_id, created_at desc);

-- Used by the (paused) payments code to reuse a pending checkout; harmless while payments are off
alter table public.payments add column if not exists checkout_url text;

-- 2. "WHY THIS WORKED" CACHE
create table if not exists public.video_analyses (
  video_id text primary key references public.videos(video_id) on delete cascade,
  prompt_version integer not null,
  evidence_source text not null check (evidence_source in ('video', 'metadata')),
  evidence_hash text not null,
  analysis jsonb not null,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.video_analyses enable row level security;
drop policy if exists "Curators read analyses" on public.video_analyses;
create policy "Curators read analyses" on public.video_analyses for select using (public.is_curator());
revoke all on public.video_analyses from anon, authenticated;
grant select on public.video_analyses to authenticated;   -- still limited to curators by the policy above
grant all on public.video_analyses to service_role;

-- CHECK: every value should be true
select
  exists (select 1 from pg_proc where proname = 'reserve_script_slot') as atomic_limit_ready,
  exists (select 1 from pg_proc where proname = 'release_script_slot') as release_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'video_analyses') as analyses_cache_ready,
  exists (select 1 from pg_policies where tablename = 'videos' and policyname = 'Public can read videos') as outlier_feed_still_readable;
