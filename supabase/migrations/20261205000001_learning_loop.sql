-- =====================================================================================
-- CreatorLab migration 12: learning from usage, safely (Phase 4). Additive only.
--
-- Nothing retrains a model. Two layers:
--   a) Immediate: the Creator Engine retrieves the user's own profile/history and APPROVED examples from a
--      curated library per niche as style references.
--   b) Ongoing: a weekly job copies ANONYMIZED scripts from users who OPTED IN, and that other users' signals
--      marked good (thumbs up or copied, never thumbs down), into a review queue. An admin reviews, edits,
--      approves or rejects. Only approved examples are ever used in prompts. Admins can download the queue
--      as a JSONL file.
--
-- Privacy: opt-in is off by default. Names (the user's own first/last/display/user name), emails and phone numbers
-- are replaced before anything enters the queue. Withdrawing consent, deleting the script or requesting account
-- deletion removes that user's examples (also approved ones). The source user is never shown to admins.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- (The "destructive operations" warning comes from "drop policy/trigger if exists" and "revoke": they only touch
-- the new objects created here.)
-- =====================================================================================

-- 1. CONSENT (off by default)
alter table public.profiles add column if not exists improvement_opt_in boolean not null default false;
alter table public.profiles add column if not exists improvement_opt_in_at timestamptz;

-- 2. FEEDBACK SIGNALS on scripts: thumbs up/down and "copied"
create table if not exists public.script_feedback (
  id uuid default gen_random_uuid() primary key,
  script_id uuid not null references public.generated_scripts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint check (rating in (-1, 1)),
  copied boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (script_id, user_id)
);
create index if not exists script_feedback_script on public.script_feedback (script_id);
alter table public.script_feedback enable row level security;
drop policy if exists "Users read own feedback" on public.script_feedback;
create policy "Users read own feedback" on public.script_feedback for select using (auth.uid() = user_id);
drop policy if exists "Users add own feedback" on public.script_feedback;
create policy "Users add own feedback" on public.script_feedback for insert
  with check (auth.uid() = user_id and exists (select 1 from public.generated_scripts s where s.id = script_id and s.user_id = auth.uid()));
drop policy if exists "Users change own feedback" on public.script_feedback;
create policy "Users change own feedback" on public.script_feedback for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own feedback" on public.script_feedback;
create policy "Users delete own feedback" on public.script_feedback for delete using (auth.uid() = user_id);
grant select, insert, update, delete on public.script_feedback to authenticated;
revoke all on public.script_feedback from anon;

-- 3. REVIEW QUEUE + CURATED LIBRARY (one table; status decides)
create table if not exists public.curated_examples (
  id uuid default gen_random_uuid() primary key,
  niche_id text not null references public.niches(id) on delete cascade,
  kind text not null default 'script' check (kind in ('script', 'hook', 'pattern')),
  title text not null,
  prompt text,                 -- the (anonymized) request that produced it
  content text not null,       -- the (anonymized) script
  duration_seconds integer,
  signals jsonb not null default '{}'::jsonb,   -- {"up": bool, "copied": bool}
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  source_script_id uuid unique references public.generated_scripts(id) on delete cascade,  -- deleting the script removes it
  source_user_id uuid references public.profiles(id) on delete cascade,                    -- never shown; used to honour withdrawal
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint curated_examples_content_length check (char_length(content) <= 40000)
);
create index if not exists curated_examples_niche_status on public.curated_examples (niche_id, status, created_at desc);
alter table public.curated_examples enable row level security;
drop policy if exists "Everyone reads approved examples" on public.curated_examples;
create policy "Everyone reads approved examples" on public.curated_examples for select to authenticated using (status = 'approved' or public.is_admin());
drop policy if exists "Admins delete examples" on public.curated_examples;
create policy "Admins delete examples" on public.curated_examples for delete using (public.is_admin());
revoke all on public.curated_examples from anon, authenticated;
-- Column-level read: the source user and script are never readable through the API
grant select (id, niche_id, kind, title, prompt, content, duration_seconds, signals, status, review_note, reviewed_at, created_at, updated_at)
  on public.curated_examples to authenticated;
grant delete on public.curated_examples to authenticated;

-- 4. ANONYMIZING: emails, phone numbers and the user's own names
create or replace function public.anonymize_text(p_text text, p_names text[])
returns text language plpgsql immutable set search_path = public as $$
declare
  t text := coalesce(p_text, '');
  n text;
begin
  t := regexp_replace(t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[EMAIL]', 'g');
  t := regexp_replace(t, '\+?\d[\d\s().-]{6,}\d', '[PHONE]', 'g');
  foreach n in array coalesce(p_names, array[]::text[]) loop
    if n is not null and char_length(trim(n)) >= 2 then
      t := regexp_replace(t, '\m' || regexp_replace(trim(n), '([.*+?^${}()|\[\]\\])', '\\\1', 'g') || '\M', '[NAME]', 'gi');
    end if;
  end loop;
  return t;
end;
$$;

-- 5. COLLECT: consented + signalled-good scripts -> review queue (admins, or the weekly job)
create or replace function public.collect_improvement_candidates(p_since interval default interval '30 days')
returns integer language plpgsql security definer set search_path = public as $$
declare
  added integer;
begin
  -- API callers must be admins; the scheduled job runs without a signed-in user
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only admins can collect examples.';
  end if;
  insert into public.curated_examples (niche_id, kind, title, prompt, content, duration_seconds, signals, source_script_id, source_user_id)
  select s.niche_id, 'script',
         left(public.anonymize_text(s.topic, array[p.first_name, p.last_name, p.display_name, p.username]), 200),
         left(public.anonymize_text(s.input, array[p.first_name, p.last_name, p.display_name, p.username]), 4000),
         public.anonymize_text(s.script, array[p.first_name, p.last_name, p.display_name, p.username]),
         s.duration_seconds,
         jsonb_build_object('up', coalesce(f.rating, 0) = 1, 'copied', coalesce(f.copied, false)),
         s.id, s.user_id
    from public.generated_scripts s
    join public.profiles p on p.id = s.user_id
    join public.script_feedback f on f.script_id = s.id and f.user_id = s.user_id
   where p.improvement_opt_in = true
     and p.deletion_requested_at is null
     and s.niche_id is not null
     and s.created_at >= now() - p_since
     and (f.rating = 1 or (f.copied and coalesce(f.rating, 0) <> -1))
  on conflict (source_script_id) do update
     set signals = excluded.signals, updated_at = now()
   where public.curated_examples.status = 'pending';
  get diagnostics added = row_count;
  return added;
end;
$$;
revoke all on function public.collect_improvement_candidates(interval) from public, anon;
grant execute on function public.collect_improvement_candidates(interval) to authenticated;

-- 6. REVIEW (admins): approve / reject / edit, logged in the audit log
create or replace function public.review_curated_example(p_id uuid, p_status text, p_content text default null, p_title text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can review examples.'; end if;
  if p_status not in ('pending', 'approved', 'rejected') then raise exception 'Unknown status.'; end if;
  update public.curated_examples
     set status = p_status,
         content = coalesce(nullif(trim(p_content), ''), content),
         title = coalesce(nullif(trim(p_title), ''), title),
         review_note = p_note,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         updated_at = now()
   where id = p_id;
  if not found then raise exception 'Example not found.'; end if;
  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'example_reviewed', p_id::text, jsonb_build_object('status', p_status, 'edited', p_content is not null));
end;
$$;
revoke all on function public.review_curated_example(uuid, text, text, text, text) from public, anon;
grant execute on function public.review_curated_example(uuid, text, text, text, text) to authenticated;

-- 7. RESPECT WITHDRAWAL AND DELETION: remove the user's examples (all statuses)
create or replace function public.forget_improvement_examples()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.improvement_opt_in = false and coalesce(old.improvement_opt_in, false) = true)
     or (new.deletion_requested_at is not null and old.deletion_requested_at is null) then
    delete from public.curated_examples where source_user_id = new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists forget_improvement_examples on public.profiles;
create trigger forget_improvement_examples after update of improvement_opt_in, deletion_requested_at on public.profiles
  for each row execute function public.forget_improvement_examples();

-- 8. ADMIN OVERVIEW (counts only; no private content)
create or replace function public.learning_overview(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then raise exception 'Only admins can see this.'; end if;
  return jsonb_build_object(
    'days', p_days,
    'scripts', (select count(*) from public.generated_scripts where created_at >= since),
    'chats', (select count(*) from public.chats where created_at >= since),
    'messages', (select count(*) from public.chat_messages where created_at >= since),
    'thumbs_up', (select count(*) from public.script_feedback where rating = 1 and updated_at >= since),
    'thumbs_down', (select count(*) from public.script_feedback where rating = -1 and updated_at >= since),
    'copied', (select count(*) from public.script_feedback where copied and updated_at >= since),
    'users', (select count(*) from public.profiles),
    'opted_in', (select count(*) from public.profiles where improvement_opt_in),
    'examples', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.curated_examples group by status) x),
    'scripts_by_niche', (select coalesce(jsonb_object_agg(niche_id, n), '{}'::jsonb) from (select niche_id, count(*) n from public.generated_scripts where created_at >= since and niche_id is not null group by niche_id) y)
  );
end;
$$;
revoke all on function public.learning_overview(integer) from public, anon;
grant execute on function public.learning_overview(integer) to authenticated;

-- 9. WEEKLY JOB (Mondays 03:00 UTC). Skipped quietly if pg_cron is not available; admins can also "Collect now".
do $$
begin
  execute 'create extension if not exists pg_cron';
  perform cron.unschedule(jobid) from cron.job where jobname = 'creatorlab-collect-examples';
  perform cron.schedule('creatorlab-collect-examples', '0 3 * * 1', 'select public.collect_improvement_candidates(interval ''8 days'')');
exception when others then
  raise notice 'Weekly job not scheduled (pg_cron unavailable: %). Use "Collect now" in the admin portal.', sqlerrm;
end;
$$;

-- CHECK: every value should be true (weekly_job may be false if pg_cron is not enabled; that is fine)
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'improvement_opt_in') as consent_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'script_feedback') as feedback_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'curated_examples') as library_ready,
  exists (select 1 from pg_proc where proname = 'collect_improvement_candidates') as collector_ready,
  exists (select 1 from pg_extension where extname = 'pg_cron') as weekly_job;
