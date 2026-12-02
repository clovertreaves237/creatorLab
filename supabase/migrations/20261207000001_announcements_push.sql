-- =====================================================================================
-- CreatorLab migration 14: "What's new" announcements, optional web push, personal accent colour (Phase 6).
-- Additive only.
--
-- 1. announcements: entries an admin publishes in the admin portal (title, short description, link). Publishing puts
--    one notification under every targeted user's bell (type 'announcement'); read/unread is tracked per user on that
--    notification (notifications.read_at). Nothing is sent automatically (never on a GitHub push).
-- 2. push_subscriptions: phone/desktop push, only for users who switch it on. An admin's publish can also send a push.
-- 3. profiles.ui_accent: the user's accent colour from the theme settings (palette or custom), or null.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- ("Destructive operations" warning = "drop policy/constraint if exists" and "revoke" on the new objects only.)
-- =====================================================================================

-- 3. Accent colour
alter table public.profiles add column if not exists ui_accent text;
alter table public.profiles drop constraint if exists profiles_ui_accent;
alter table public.profiles add constraint profiles_ui_accent check (ui_accent is null or ui_accent ~ '^#[0-9a-f]{6}$');

-- 1. Announcements
create table if not exists public.announcements (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  body text not null,
  link text,
  audience text not null default 'all',
  published_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz not null default now(),
  notified integer not null default 0,
  push_sent integer not null default 0,
  push_failed integer not null default 0,
  constraint announcements_title_length check (char_length(title) between 3 and 100),
  constraint announcements_body_length check (char_length(body) between 3 and 300),
  constraint announcements_link check (link is null or (char_length(link) <= 300 and (link like '/%' or link like 'https://%')))
);
create index if not exists announcements_published on public.announcements (published_at desc);
alter table public.announcements enable row level security;
drop policy if exists "Signed-in users read announcements" on public.announcements;
create policy "Signed-in users read announcements" on public.announcements for select to authenticated using (true);
revoke all on public.announcements from anon;
grant select on public.announcements to authenticated;

create or replace function public.publish_announcement(p_title text, p_body text, p_link text default null, p_audience text default 'all')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_count integer;
begin
  if not public.is_admin() then raise exception 'Only admins can publish announcements.'; end if;
  insert into public.announcements (title, body, link, audience, published_by)
  values (trim(p_title), trim(p_body), nullif(trim(coalesce(p_link, '')), ''), coalesce(p_audience, 'all'), auth.uid())
  returning id into v_id;
  insert into public.notifications (user_id, type, title, body, link, data)
  select p.id, 'announcement', 'New: ' || trim(p_title), trim(p_body), coalesce(nullif(trim(coalesce(p_link, '')), ''), '/whats-new'),
         jsonb_build_object('announcement_id', v_id)
    from public.profiles p
   where p.deletion_requested_at is null
     and case
       when p_audience = 'all' then true
       when p_audience = 'curators' then p.role = 'curator'
       when p_audience = 'admins' then p.role in ('admin', 'super_admin')
       else exists (select 1 from public.user_niches un where un.user_id = p.id and un.niche_id = p_audience)
     end;
  get diagnostics v_count = row_count;
  update public.announcements set notified = v_count where id = v_id;
  insert into public.audit_log (actor_id, action, target, details)
  values (auth.uid(), 'announcement_published', v_id::text, jsonb_build_object('title', p_title, 'audience', p_audience, 'recipients', v_count));
  return jsonb_build_object('id', v_id, 'notified', v_count);
end;
$$;
revoke all on function public.publish_announcement(text, text, text, text) from public, anon;
grant execute on function public.publish_announcement(text, text, text, text) to authenticated;

-- Read / unread per announcement (from the users' notifications); admins only
create or replace function public.announcement_stats(p_limit integer default 30)
returns table (id uuid, title text, body text, link text, audience text, published_at timestamptz, notified integer, read_count bigint, push_sent integer, push_failed integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can see this.'; end if;
  return query
    select a.id, a.title, a.body, a.link, a.audience, a.published_at, a.notified,
           (select count(*) from public.notifications n where n.type = 'announcement' and n.data->>'announcement_id' = a.id::text and n.read_at is not null),
           a.push_sent, a.push_failed
      from public.announcements a
     order by a.published_at desc
     limit greatest(1, least(p_limit, 200));
end;
$$;
revoke all on function public.announcement_stats(integer) from public, anon;
grant execute on function public.announcement_stats(integer) to authenticated;

-- 2. Web push subscriptions (opt-in)
create table if not exists public.push_subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  constraint push_endpoint_https check (endpoint like 'https://%' and char_length(endpoint) <= 1000)
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Users read own push" on public.push_subscriptions;
create policy "Users read own push" on public.push_subscriptions for select using (auth.uid() = user_id);
drop policy if exists "Users add own push" on public.push_subscriptions;
create policy "Users add own push" on public.push_subscriptions for insert with check (auth.uid() = user_id);
drop policy if exists "Users remove own push" on public.push_subscriptions;
create policy "Users remove own push" on public.push_subscriptions for delete using (auth.uid() = user_id);
revoke all on public.push_subscriptions from anon;
grant select, insert, delete on public.push_subscriptions to authenticated;

-- Who to push for one announcement (admins only; the server sends, then reports the result)
create or replace function public.announcement_push_targets(p_id uuid)
returns table (endpoint text, p256dh text, auth text)
language plpgsql stable security definer set search_path = public as $$
declare
  v_audience text;
begin
  if not public.is_admin() then raise exception 'Only admins can send pushes.'; end if;
  select a.audience into v_audience from public.announcements a where a.id = p_id;
  if v_audience is null then raise exception 'Announcement not found.'; end if;
  return query
    select s.endpoint, s.p256dh, s.auth
      from public.push_subscriptions s
      join public.profiles p on p.id = s.user_id
     where p.deletion_requested_at is null
       and case
         when v_audience = 'all' then true
         when v_audience = 'curators' then p.role = 'curator'
         when v_audience = 'admins' then p.role in ('admin', 'super_admin')
         else exists (select 1 from public.user_niches un where un.user_id = p.id and un.niche_id = v_audience)
       end;
end;
$$;
revoke all on function public.announcement_push_targets(uuid) from public, anon;
grant execute on function public.announcement_push_targets(uuid) to authenticated;

-- Record the push result and drop subscriptions the push service says are gone (expired / uninstalled)
create or replace function public.record_push_result(p_id uuid, p_sent integer, p_failed integer, p_gone text[] default array[]::text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can send pushes.'; end if;
  update public.announcements set push_sent = push_sent + greatest(p_sent, 0), push_failed = push_failed + greatest(p_failed, 0) where id = p_id;
  delete from public.push_subscriptions where endpoint = any(coalesce(p_gone, array[]::text[]));
end;
$$;
revoke all on function public.record_push_result(uuid, integer, integer, text[]) from public, anon;
grant execute on function public.record_push_result(uuid, integer, integer, text[]) to authenticated;

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'announcements') as announcements_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'push_subscriptions') as push_ready,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'ui_accent') as accent_ready;
