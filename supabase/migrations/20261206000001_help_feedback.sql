-- =====================================================================================
-- CreatorLab migration 13: Help Center tour + feedback (Phase 5). Additive only.
--
-- 1. profiles.tour_completed_at: the first-time tour is shown once per account (any device).
-- 2. feedback: bug reports, ideas, questions, praise, "was this helpful?" on help topics, and "what went wrong"
--    after a thumbs-down on a script. Users see their own; admins see all.
-- 3. respond_feedback(): an admin sets the status and (optionally) replies; the reply reaches the user as an
--    in-app notification (bell). Logged in the audit log.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- ("Destructive operations" warning = "drop policy if exists" on the new table only.)
-- =====================================================================================

alter table public.profiles add column if not exists tour_completed_at timestamptz;

create table if not exists public.feedback (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('bug', 'idea', 'question', 'praise', 'article', 'script')),
  message text,
  rating smallint check (rating between 1 and 5),
  page text,
  context jsonb not null default '{}'::jsonb,   -- e.g. {"article": "chats", "helpful": true} or {"script_id": "...", "reasons": [...]}
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved', 'closed')),
  admin_reply text,
  replied_by uuid references public.profiles(id) on delete set null,
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feedback_message_length check (message is null or char_length(message) <= 2000),
  constraint feedback_page_length check (page is null or char_length(page) <= 300),
  constraint feedback_reply_length check (admin_reply is null or char_length(admin_reply) <= 1000)
);
create index if not exists feedback_status_created on public.feedback (status, created_at desc);
create index if not exists feedback_user_created on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
drop policy if exists "Users send own feedback" on public.feedback;
create policy "Users send own feedback" on public.feedback for insert with check (auth.uid() = user_id and status = 'new' and admin_reply is null);
drop policy if exists "Users read own feedback" on public.feedback;
create policy "Users read own feedback" on public.feedback for select using (auth.uid() = user_id or public.is_admin());
grant select, insert on public.feedback to authenticated;
revoke all on public.feedback from anon;

create or replace function public.respond_feedback(p_id uuid, p_status text, p_reply text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  f public.feedback%rowtype;
  reply text := nullif(trim(coalesce(p_reply, '')), '');
begin
  if not public.is_admin() then raise exception 'Only admins can respond to feedback.'; end if;
  if p_status not in ('new', 'in_progress', 'resolved', 'closed') then raise exception 'Unknown status.'; end if;
  select * into f from public.feedback where id = p_id;
  if not found then raise exception 'Feedback not found.'; end if;
  update public.feedback
     set status = p_status,
         admin_reply = coalesce(left(reply, 1000), admin_reply),
         replied_by = case when reply is not null then auth.uid() else replied_by end,
         replied_at = case when reply is not null then now() else replied_at end,
         updated_at = now()
   where id = p_id;
  if reply is not null then
    insert into public.notifications (user_id, type, title, body, link, data)
    values (f.user_id, 'feedback_reply', 'The CreatorLab team replied to your feedback', left(reply, 300), '/help#my-feedback',
            jsonb_build_object('feedback_id', p_id, 'status', p_status));
  end if;
  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'feedback_responded', p_id::text, jsonb_build_object('status', p_status, 'replied', reply is not null));
end;
$$;
revoke all on function public.respond_feedback(uuid, text, text) from public, anon;
grant execute on function public.respond_feedback(uuid, text, text) to authenticated;

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'tour_completed_at') as tour_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'feedback') as feedback_ready,
  exists (select 1 from pg_proc where proname = 'respond_feedback') as replies_ready;
