-- =====================================================================================
-- CreatorLab migration 16: managed FAQ (frequently asked questions). Additive only.
--
-- Admins publish questions and answers (English, optional French) from the admin portal (FAQ tab) and choose where
-- they show: the landing page, the Help Center, or both. Every answer carries a "last checked" date, and the admin
-- tab flags answers not checked for 90 days, so the public page keeps saying what is true about CreatorLab.
-- Anyone (also signed-out visitors) can read published answers; only admins can change them. Every change is
-- written to the audit log.
--
-- Starts with the answers the site already showed, checked against the current facts (Dec 2026). Re-running this
-- file never overwrites an answer an admin has edited (on conflict do nothing).
--
-- HOW TO APPLY: Supabase Dashboard -> SQL Editor -> New query -> paste this file -> Run -> "Run query".
-- ("Destructive operations" warning = "drop policy/trigger if exists" on the new table only.)
-- =====================================================================================

create table if not exists public.faqs (
  id uuid default gen_random_uuid() primary key,
  slug text not null unique,
  question text not null,
  answer text not null,
  question_fr text,
  answer_fr text,
  placement text not null default 'both',
  position integer not null default 100,
  published boolean not null default true,
  reviewed_at timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint faqs_slug check (slug ~ '^[a-z0-9-]{3,60}$'),
  constraint faqs_question_length check (char_length(question) between 5 and 200),
  constraint faqs_answer_length check (char_length(answer) between 5 and 1200),
  constraint faqs_question_fr_length check (question_fr is null or char_length(question_fr) between 5 and 200),
  constraint faqs_answer_fr_length check (answer_fr is null or char_length(answer_fr) between 5 and 1200),
  constraint faqs_placement check (placement in ('landing', 'help', 'both'))
);
create index if not exists faqs_order on public.faqs (position, created_at);

alter table public.faqs enable row level security;
drop policy if exists "Anyone reads published faqs" on public.faqs;
create policy "Anyone reads published faqs" on public.faqs for select using (published or public.is_admin());
drop policy if exists "Admins manage faqs" on public.faqs;
create policy "Admins manage faqs" on public.faqs for all using (public.is_admin()) with check (public.is_admin());
grant select on public.faqs to anon, authenticated;
grant insert, update, delete on public.faqs to authenticated;

-- Audit every change
create or replace function public.audit_faq_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log (actor_id, action, target, details)
  values (
    auth.uid(),
    case tg_op when 'INSERT' then 'faq_created' when 'UPDATE' then 'faq_updated' else 'faq_deleted' end,
    coalesce(new.slug, old.slug),
    jsonb_build_object('question', coalesce(new.question, old.question), 'published', coalesce(new.published, old.published), 'placement', coalesce(new.placement, old.placement))
  );
  return coalesce(new, old);
end;
$$;
drop trigger if exists faqs_audit on public.faqs;
create trigger faqs_audit after insert or update or delete on public.faqs
  for each row when (auth.uid() is not null) execute function public.audit_faq_change();

-- Starting answers (true as of December 2026)
insert into public.faqs (slug, question, answer, question_fr, answer_fr, placement, position) values
('who-is-it-for', 'Who is CreatorLab for?',
 'Beginner and intermediate short-form creators in Cameroon and across Africa who want to learn what works on TikTok and YouTube, then write their own scripts with that knowledge.',
 'À qui s''adresse CreatorLab ?',
 'Aux créateurs de vidéos courtes débutants et intermédiaires au Cameroun et partout en Afrique qui veulent comprendre ce qui marche sur TikTok et YouTube, puis écrire leurs propres scripts avec ces connaissances.',
 'landing', 10),
('is-it-free', 'Is CreatorLab free?',
 'Yes. Every account can use every feature and see every video in every niche. To keep the service fast for everyone, each account can write up to 20 scripts a day.',
 'CreatorLab est-il gratuit ?',
 'Oui. Chaque compte peut utiliser toutes les fonctionnalités et voir toutes les vidéos de toutes les niches. Pour que le service reste rapide pour tous, chaque compte peut écrire jusqu''à 20 scripts par jour.',
 'both', 20),
('connect-accounts', 'Do I have to connect my social media accounts?',
 'No. CreatorLab only uses public performance numbers for the curated creators. You never link your own TikTok or YouTube account.',
 'Dois-je connecter mes réseaux sociaux ?',
 'Non. CreatorLab utilise uniquement les chiffres publics des créateurs sélectionnés. Vous ne reliez jamais votre propre compte TikTok ou YouTube.',
 'landing', 30),
('script-length', 'How long can my scripts be?',
 'Any length from 15 seconds to 30 minutes. Ask in the Creator Engine, pick a preset or type your own length. Long scripts are written section by section.',
 'Quelle durée peuvent avoir mes scripts ?',
 'De 15 secondes à 30 minutes. Demandez dans le Moteur Créateur, choisissez une durée prédéfinie ou tapez la vôtre. Les longs scripts sont écrits partie par partie.',
 'both', 40),
('why-this-worked', 'Where does the “Why this worked” analysis come from?',
 'For YouTube videos, Gemini studies the video itself (what is said and shown) together with its public numbers. For TikTok videos it uses the caption, thumbnail and public numbers, and the breakdown says clearly that it is a limited analysis. Every reason shows the evidence it rests on.',
 'D''où vient l''analyse « Pourquoi ça a marché » ?',
 'Pour les vidéos YouTube, Gemini étudie la vidéo elle-même (ce qui est dit et montré) avec ses chiffres publics. Pour les vidéos TikTok, il utilise la légende, la miniature et les chiffres publics, et l''analyse indique clairement qu''elle est limitée. Chaque raison montre la preuve sur laquelle elle s''appuie.',
 'landing', 50),
('privacy', 'How is my personal data protected?',
 'In line with Cameroon Law No. 2024/017 on personal data protection, your Creator Engine chats are private to you: only you can see them, you can delete any chat at any time, and they are never used to train AI or improve CreatorLab without your permission.',
 'Comment mes données personnelles sont-elles protégées ?',
 'Conformément à la loi camerounaise n° 2024/017 sur la protection des données personnelles, vos discussions avec le Moteur Créateur sont privées : vous seul pouvez les voir, vous pouvez les supprimer à tout moment, et elles ne servent jamais à entraîner une IA ou à améliorer CreatorLab sans votre accord.',
 'landing', 60),
('language', 'Can I use CreatorLab and write scripts in French?',
 'Yes. Tap EN / FR at the top to use the whole site in French; the Creator Engine then replies and writes scripts in French. You can also ask for another language in the chat, for example Pidgin.',
 'Puis-je utiliser CreatorLab et écrire des scripts en français ?',
 'Oui. Touchez EN / FR en haut pour utiliser tout le site en français ; le Moteur Créateur répond et écrit alors les scripts en français. Vous pouvez aussi demander une autre langue dans la discussion, par exemple le pidgin.',
 'both', 70),
('why-register', 'Why must visitors register to view creator lists?',
 'Visitor access is limited to the landing page and sign-up. Creators, topic search and script writing need a free account, which keeps the service stable for registered creators.',
 'Pourquoi faut-il s''inscrire pour voir les créateurs ?',
 'Les visiteurs n''ont accès qu''à la page d''accueil et à l''inscription. Les créateurs, la recherche de sujets et la rédaction de scripts demandent un compte gratuit, ce qui garde le service stable pour les créateurs inscrits.',
 'landing', 80),
('edit-copy', 'Can I edit and copy my scripts?',
 'Yes. Every script opens in an editor inside the app; you can copy it with one click, download it as a text file, and find it again in Profile > Script History.',
 'Puis-je modifier et copier mes scripts ?',
 'Oui. Chaque script s''ouvre dans un éditeur intégré à l''appli ; vous pouvez le copier en un clic, le télécharger en fichier texte et le retrouver dans Profil > Historique des scripts.',
 'landing', 90),
('niche-missing', 'Why can''t I pick some niches?',
 'Only live niches can be picked: Branding & Marketing, Content Creation and Tech News. Faceless Content and Startups & Founders are coming soon.',
 'Pourquoi ne puis-je pas choisir certaines niches ?',
 'Seules les niches disponibles peuvent être choisies : branding et marketing, création de contenu et actu tech. Contenu sans visage et Startups et fondateurs arrivent bientôt.',
 'help', 110),
('no-creators', 'The creators did not load.',
 'Check your connection and reload the page. Your niches, chats and scripts are safe.',
 'Les créateurs ne se sont pas chargés.',
 'Vérifiez votre connexion et rechargez la page. Vos niches, discussions et scripts sont en sécurité.',
 'help', 120),
('confirmation-email', 'I did not get the confirmation email.',
 'Check your spam folder, then sign in again to resend it.',
 'Je n''ai pas reçu l''e-mail de confirmation.',
 'Regardez dans vos spams, puis reconnectez-vous pour le renvoyer.',
 'help', 130),
('script-use', 'Can I use the scripts I write?',
 'Yes, for your own content. You are responsible for what you publish. See the Terms of Service.',
 'Puis-je utiliser les scripts que j''écris ?',
 'Oui, pour votre propre contenu. Vous êtes responsable de ce que vous publiez. Voir les conditions d''utilisation.',
 'help', 140),
('wrong-reply', 'I asked a question and got a script (or the other way round).',
 'Tell it directly: "no script, just ideas" or "write the script now". It follows the latest message.',
 'J''ai posé une question et reçu un script (ou l''inverse).',
 'Dites-le directement : « pas de script, juste des idées » ou « écris le script maintenant ». Il suit le dernier message.',
 'help', 150),
('delete-data', 'How do I delete my data?',
 'Delete chats in the Creator Engine, scripts in Profile > Script History, and your account in Account Settings (removed within 90 days).',
 'Comment supprimer mes données ?',
 'Supprimez les discussions dans le Moteur Créateur, les scripts dans Profil > Historique des scripts, et votre compte dans Paramètres du compte (supprimé sous 90 jours).',
 'help', 160)
on conflict (slug) do nothing;

-- CHECK: both values should be true
select
  exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'faqs') as faqs_ready,
  (select count(*) from public.faqs) >= 15 as starting_answers_loaded;
