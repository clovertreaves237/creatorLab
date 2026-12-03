-- =====================================================================================
-- CreatorLab migration 17: AI address and models managed from the admin portal. Additive only.
--
-- Four settings in app_settings (JSON strings):
--   ai_base_url        the AI API address, e.g. https://generativelanguage.googleapis.com/v1beta  (SUPER ADMIN ONLY)
--   ai_model_primary   model tried first for chat, scripts, sounds and topic search
--   ai_model_fallback  model used when the first one is busy or fails
--   ai_model_analysis  model for "Why this worked" (must be able to read YouTube videos)
-- No row = the default written in the code (src/lib/ai/config.ts), so nothing changes until an admin saves.
-- The API key is NOT stored here: it stays a server secret (GEMINI_API_KEY in Vercel / .env.local).
--
-- ai_settings() lets the server read these four values without a signed-in user (they are not secret).
-- The address decides where the server sends its secret key, so only the super admin may change ai_base_url:
-- enforced by a trigger in the database, not only in the app.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- ("Destructive operations" warning = "drop trigger if exists" and "revoke" on the new objects only.)
-- =====================================================================================

create or replace function public.ai_settings()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    from public.app_settings
   where key in ('ai_base_url', 'ai_model_primary', 'ai_model_fallback', 'ai_model_analysis');
$$;
revoke all on function public.ai_settings() from public;
grant execute on function public.ai_settings() to anon, authenticated;

-- Only the super admin may set or change the AI address
create or replace function public.guard_ai_base_url()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.key, old.key) = 'ai_base_url' and not public.is_super_admin() then
    raise exception 'Only the super admin can change the AI address.';
  end if;
  return coalesce(new, old);
end;
$$;
drop trigger if exists app_settings_guard_ai_base_url on public.app_settings;
create trigger app_settings_guard_ai_base_url before insert or update or delete on public.app_settings
  for each row execute function public.guard_ai_base_url();

-- CHECK: should be true
select exists (select 1 from pg_proc where proname = 'ai_settings') as ai_settings_ready;
