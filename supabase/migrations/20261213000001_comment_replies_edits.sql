-- =====================================================================================
-- CreatorLab migration 20: replies (one level) and editing your own comment (redesign Phase 3). Additive only.
--
-- 1. video_comments.parent_id  a reply points at a top-level comment of the same video (never a reply to a reply).
--    Replies have no tag; top-level comments still need one (Hook, Structure, Idea I'll try, Question).
-- 2. video_comments.edited_at  set when the author edits; the thread shows "edited".
-- 3. edit_video_comment(id, body)  the author changes the text only (2-500 characters); nothing else can change.
-- 4. video_comment_thread() also returns parent_id and edited_at.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- Requires migration 18. Safe to run more than once. The last SELECT should show three "true".
-- =====================================================================================

alter table public.video_comments add column if not exists parent_id uuid references public.video_comments(id) on delete cascade;
alter table public.video_comments add column if not exists edited_at timestamptz;
alter table public.video_comments alter column tag drop not null;
do $$ begin
  alter table public.video_comments add constraint video_comments_tag_on_top_level check (parent_id is not null or tag is not null);
exception when duplicate_object then null; end $$;
create index if not exists video_comments_parent on public.video_comments (parent_id, created_at);

-- A reply must answer a top-level comment of the same video
create or replace function public.check_comment_reply()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.video_comments%rowtype;
begin
  if new.parent_id is null then return new; end if;
  select * into p from public.video_comments where id = new.parent_id;
  if not found then raise exception 'That comment no longer exists.'; end if;
  if p.parent_id is not null then raise exception 'Replies go under the first comment, not under another reply.'; end if;
  if p.video_id <> new.video_id then raise exception 'A reply must stay on the same video.'; end if;
  new.tag := null;
  return new;
end;
$$;
drop trigger if exists video_comments_reply_check on public.video_comments;
create trigger video_comments_reply_check before insert on public.video_comments for each row execute function public.check_comment_reply();

create or replace function public.edit_video_comment(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare txt text := trim(coalesce(p_body, ''));
begin
  if char_length(txt) < 2 or char_length(txt) > 500 then raise exception 'Comments are 2 to 500 characters.'; end if;
  update public.video_comments set body = txt, edited_at = now() where id = p_id and user_id = auth.uid();
  if not found then raise exception 'You can only edit your own comments.'; end if;
end;
$$;
revoke all on function public.edit_video_comment(uuid, text) from public, anon;
grant execute on function public.edit_video_comment(uuid, text) to authenticated;

drop function if exists public.video_comment_thread(text);
create or replace function public.video_comment_thread(p_video text)
returns table (
  id uuid, parent_id uuid, tag text, body text, created_at timestamptz, edited_at timestamptz, hidden boolean, hidden_reason text,
  mine boolean, reported_by_me boolean, report_count integer,
  author_name text, author_username text, author_avatar text, author_role text
)
language sql stable security definer set search_path = public as $$
  select c.id, c.parent_id, c.tag, c.body, c.created_at, c.edited_at, c.hidden_at is not null, c.hidden_reason,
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
  limit 300
$$;
revoke all on function public.video_comment_thread(text) from public, anon;
grant execute on function public.video_comment_thread(text) to authenticated;

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'video_comments' and column_name = 'parent_id') as replies_ready,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'video_comments' and column_name = 'edited_at') as edits_ready,
  exists (select 1 from pg_proc where proname = 'edit_video_comment') as edit_function_ready;
