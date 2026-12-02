-- =====================================================================================
-- CreatorLab migration 11: personalization profile (Phase 3). Additive only.
--
-- Adds two free-text personalization fields to profiles (goals, platforms, experience, language and
-- location already exist from onboarding). Users edit, view and clear them on their profile; the Creator
-- Engine reads them on every request (src/lib/chat/profile.ts already uses them when present).
-- Roles stay protected by the existing protect_profile_role trigger.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- (Supabase may warn about "destructive operations" because of "drop constraint if exists": it only
-- replaces the length checks on these two new columns.)
-- =====================================================================================

alter table public.profiles add column if not exists audience text;
alter table public.profiles add column if not exists content_style text;
alter table public.profiles add column if not exists personalization_updated_at timestamptz;

alter table public.profiles drop constraint if exists profiles_audience_length;
alter table public.profiles add constraint profiles_audience_length check (audience is null or char_length(audience) <= 300);
alter table public.profiles drop constraint if exists profiles_content_style_length;
alter table public.profiles add constraint profiles_content_style_length check (content_style is null or char_length(content_style) <= 300);

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'audience') as audience_ready,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'content_style') as content_style_ready;
