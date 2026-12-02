-- =====================================================================================
-- CreatorLab migration 10: Creator Engine chats (Phase 2). Additive only: no existing data changes.
--
-- 1. chats          one conversation per row, per user and niche (each niche keeps its own history)
-- 2. chat_messages  every message in a chat (user and CreatorLab), so replies build on earlier ones
-- 3. generated_scripts gains chat_id, input and duration_seconds (scripts link back to their chat)
--
-- Owner decision 2026-12-02: chats and the text users type are stored for the user's own use
-- (SRS FR-33 relaxed). Users can rename and delete chats; deleting a chat deletes its messages.
-- Only the owner can read or change their chats (row-level security). Nothing here is used to
-- train or improve anything (that needs the Phase 4 opt-in).
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run. Safe to run again.
-- The old one-shot script writer keeps working before and after this migration.
-- =====================================================================================

-- 1. CHATS
create table if not exists public.chats (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  niche_id text not null references public.niches(id) on delete cascade,
  title text not null default 'New chat',
  -- Summary of the chat this one continues (set when a full chat hands over to a new one)
  seed_summary text,
  parent_chat_id uuid references public.chats(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'complete')),
  message_count integer not null default 0,
  token_estimate integer not null default 0,
  title_locked boolean not null default false,   -- true once the user renames it (no more auto-titles)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chats_title_length check (char_length(title) between 1 and 120),
  constraint chats_summary_length check (seed_summary is null or char_length(seed_summary) <= 6000)
);
create index if not exists chats_user_niche_updated on public.chats (user_id, niche_id, updated_at desc);

alter table public.chats enable row level security;
drop policy if exists "Users read own chats" on public.chats;
create policy "Users read own chats" on public.chats for select using (auth.uid() = user_id);
drop policy if exists "Users create own chats" on public.chats;
create policy "Users create own chats" on public.chats for insert with check (auth.uid() = user_id);
drop policy if exists "Users update own chats" on public.chats;
create policy "Users update own chats" on public.chats for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own chats" on public.chats;
create policy "Users delete own chats" on public.chats for delete using (auth.uid() = user_id);

-- 2. CHAT MESSAGES
create table if not exists public.chat_messages (
  id uuid default gen_random_uuid() primary key,
  chat_id uuid not null references public.chats(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  -- user messages: 'message'; replies: 'script' | 'chat' | 'clarify' | 'error'
  kind text not null default 'message' check (kind in ('message', 'script', 'chat', 'clarify', 'error')),
  content text not null,
  meta jsonb not null default '{}'::jsonb,   -- duration, word count, runtime, sections, hint, script id
  created_at timestamptz not null default now(),
  constraint chat_messages_content_length check (char_length(content) <= 60000)
);
create index if not exists chat_messages_chat_created on public.chat_messages (chat_id, created_at);

alter table public.chat_messages enable row level security;
drop policy if exists "Users read own chat messages" on public.chat_messages;
create policy "Users read own chat messages" on public.chat_messages for select using (auth.uid() = user_id);
drop policy if exists "Users add own chat messages" on public.chat_messages;
create policy "Users add own chat messages" on public.chat_messages for insert
  with check (auth.uid() = user_id and exists (select 1 from public.chats c where c.id = chat_id and c.user_id = auth.uid()));
drop policy if exists "Users delete own chat messages" on public.chat_messages;
create policy "Users delete own chat messages" on public.chat_messages for delete using (auth.uid() = user_id);

-- 3. SCRIPTS LINK BACK TO THEIR CHAT
alter table public.generated_scripts add column if not exists chat_id uuid references public.chats(id) on delete set null;
alter table public.generated_scripts add column if not exists input text;
alter table public.generated_scripts add column if not exists duration_seconds integer;
create index if not exists generated_scripts_chat on public.generated_scripts (chat_id);

-- 4. ACCESS (this project does not grant new tables automatically; RLS still decides which rows)
grant select, insert, update, delete on public.chats to authenticated;
grant select, insert, delete on public.chat_messages to authenticated;
revoke all on public.chats, public.chat_messages from anon;

-- CHECK: every value should be true
select
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'chats') as chats_ready,
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'chat_messages') as chat_messages_ready,
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'generated_scripts' and column_name = 'chat_id') as scripts_linked;
