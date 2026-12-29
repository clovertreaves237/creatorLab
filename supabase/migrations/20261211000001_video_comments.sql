-- =====================================================================================
-- CreatorLab migration 18: tagged comments on curated videos + reports. Additive only.
--
-- Goal: discussion that stays useful. Every comment is about ONE curated video and carries ONE tag
-- (hook, structure, try = "Idea I'll try", question). Short (max 500 characters), text only.
--
-- 1. video_comments: who wrote what on which video. Signed-in users read visible comments; the author and staff
--    (curators, admins) also see hidden ones. Only people who saved the video's niche can post (staff always can),
--    so each thread stays with the creators of that niche. Authors and staff can delete.
-- 2. video_comment_reports: one report per user per comment. Staff read reports.
-- 3. video_comment_thread(video): the thread with author names (profiles are private, so a function returns only
--    display name, username and avatar), "mine", and the report count for staff.
-- 4. video_comment_counts(videos[]): visible comments per video, for the badges on the video cards.
-- 5. moderate_video_comment(id, hide, reason): staff hide or show a comment; logged in the audit log.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- ("Destructive operations" warning = "drop policy if exists" on the new tables only.) Safe to run more than once.
-- =====================================================================================

create table if not exists public.video_comments (
  id uuid default gen_random_uuid() primary key,
  video_id text not null references public.videos(video_id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tag text not null check (tag in ('hook', 'structure', 'try', 'question')),
  body text not null,
  hidden_at timestamptz,
  hidden_by uuid references public.profiles(id) on delete set null,
  hidden_reason text,
  created_at timestamptz not null default now(),
  constraint video_comments_body_length check (char_length(trim(body)) between 2 and 500),
  constraint video_comments_reason_length check (hidden_reason is null or char_length(hidden_reason) <= 200)
);
create index if not exists video_comments_video_created on public.video_comments (video_id, created_at desc);
create index if not exists video_comments_user_created on public.video_comments (user_id, created_at desc);

create table if not exists public.video_comment_reports (
  comment_id uuid not null references public.video_comments(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('off_topic', 'spam', 'rude', 'other')),
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);
create index if not exists video_comment_reports_created on public.video_comment_reports (created_at desc);

-- Can the signed-in user post on this video? (saved the video's niche, or staff)
create or replace function public.can_comment_on_video(p_video text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_curator() or exists (
    select 1
    from public.videos v
    join public.creators c on c.id = v.creator_id
    join public.user_niches un on un.niche_id = c.niche_id and un.user_id = auth.uid()
    where v.video_id = p_video
  )
$$;
revoke all on function public.can_comment_on_video(text) from public, anon;
grant execute on function public.can_comment_on_video(text) to authenticated;

alter table public.video_comments enable row level security;
drop policy if exists "Signed-in users read visible comments" on public.video_comments;
create policy "Signed-in users read visible comments" on public.video_comments for select to authenticated
  using (hidden_at is null or user_id = auth.uid() or public.is_curator());
drop policy if exists "Niche members post own comments" on public.video_comments;
create policy "Niche members post own comments" on public.video_comments for insert to authenticated
  with check (user_id = auth.uid() and hidden_at is null and hidden_by is null and hidden_reason is null
              and public.can_comment_on_video(video_id));
drop policy if exists "Authors and staff delete comments" on public.video_comments;
create policy "Authors and staff delete comments" on public.video_comments for delete to authenticated
  using (user_id = auth.uid() or public.is_curator());
grant select, insert, delete on public.video_comments to authenticated;
revoke all on public.video_comments from anon;

alter table public.video_comment_reports enable row level security;
drop policy if exists "Users report others' comments" on public.video_comment_reports;
create policy "Users report others' comments" on public.video_comment_reports for insert to authenticated
  with check (reporter_id = auth.uid()
              and not exists (select 1 from public.video_comments c where c.id = comment_id and c.user_id = auth.uid()));
drop policy if exists "Staff read reports" on public.video_comment_reports;
create policy "Staff read reports" on public.video_comment_reports for select to authenticated
  using (public.is_curator() or reporter_id = auth.uid());
grant select, insert on public.video_comment_reports to authenticated;
revoke all on public.video_comment_reports from anon;

create or replace function public.video_comment_thread(p_video text)
returns table (
  id uuid, tag text, body text, created_at timestamptz, hidden boolean, hidden_reason text,
  mine boolean, reported_by_me boolean, report_count integer,
  author_name text, author_username text, author_avatar text, author_role text
)
language sql stable security definer set search_path = public as $$
  select c.id, c.tag, c.body, c.created_at, c.hidden_at is not null, c.hidden_reason,
         c.user_id = auth.uid(),
         exists (select 1 from public.video_comment_reports r where r.comment_id = c.id and r.reporter_id = auth.uid()),
         case when public.is_curator() then (select count(*)::int from public.video_comment_reports r where r.comment_id = c.id) else 0 end,
         p.display_name, p.username, p.avatar_url,
         case when p.role in ('curator', 'admin', 'super_admin') then 'staff' else 'user' end
  from public.video_comments c
  join public.profiles p on p.id = c.user_id
  where auth.uid() is not null
    and c.video_id = p_video
    and (c.hidden_at is null or c.user_id = auth.uid() or public.is_curator())
  order by c.created_at desc
  limit 200
$$;
revoke all on function public.video_comment_thread(text) from public, anon;
grant execute on function public.video_comment_thread(text) to authenticated;

create or replace function public.video_comment_counts(p_videos text[])
returns table (video_id text, comments integer)
language sql stable security definer set search_path = public as $$
  select c.video_id, count(*)::int
  from public.video_comments c
  where auth.uid() is not null and c.video_id = any (p_videos[1:100]) and c.hidden_at is null
  group by c.video_id
$$;
revoke all on function public.video_comment_counts(text[]) from public, anon;
grant execute on function public.video_comment_counts(text[]) to authenticated;

create or replace function public.moderate_video_comment(p_id uuid, p_hide boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  reason text := nullif(left(trim(coalesce(p_reason, '')), 200), '');
begin
  if not public.is_curator() then raise exception 'Only curators and admins can moderate comments.'; end if;
  update public.video_comments
     set hidden_at = case when p_hide then now() else null end,
         hidden_by = case when p_hide then auth.uid() else null end,
         hidden_reason = case when p_hide then reason else null end
   where id = p_id;
  if not found then raise exception 'Comment not found.'; end if;
  if not p_hide then delete from public.video_comment_reports where comment_id = p_id; end if;
  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), case when p_hide then 'comment_hidden' else 'comment_shown' end, p_id::text,
          jsonb_build_object('reason', reason));
end;
$$;
revoke all on function public.moderate_video_comment(uuid, boolean, text) from public, anon;
grant execute on function public.moderate_video_comment(uuid, boolean, text) to authenticated;

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'video_comments') as comments_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'video_comment_reports') as reports_ready,
  exists (select 1 from pg_proc where proname = 'video_comment_thread') as thread_ready,
  exists (select 1 from pg_proc where proname = 'moderate_video_comment') as moderation_ready;
