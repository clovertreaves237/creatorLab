-- =====================================================================================
-- CreatorLab migration 9: cache for "Why this worked" analyses (no existing data changed).
--
-- One row per video. Generated once from the video's evidence (YouTube: the video itself, read by Gemini;
-- TikTok: metadata + thumbnail only, labeled "limited"), then served instantly. Regenerated only when an
-- admin/curator asks or PROMPT_VERSION changes in the code.
-- Only the server (service role) reads and writes this table.
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run. Safe to run again.
-- =====================================================================================

create table if not exists public.video_analyses (
  video_id text primary key references public.videos(video_id) on delete cascade,
  prompt_version integer not null,
  evidence_source text not null check (evidence_source in ('video', 'metadata')),
  evidence_hash text not null,          -- hash of the transcript/evidence the analysis was built from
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

-- CHECK: should be true
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'video_analyses') as analyses_cache_ready;
