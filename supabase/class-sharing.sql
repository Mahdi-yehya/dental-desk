-- Class sharing: flashcard decks and past questions students share by course code.
-- Everything shared waits for the admin's approval before classmates can see it.
-- Run after schema.sql. Safe to run again.

-- Admins: who can approve. Nobody can read or change this table from the app.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- the admin account (by email, so no ids are written here)
insert into public.admins (user_id)
select id from auth.users where lower(email) = 'mahdiyehya234@gmail.com'
on conflict do nothing;

-- Shared decks: a copy of the author's deck (cards only, never their study progress).
create table if not exists public.shared_decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- the author's own deck in the app, so re-sharing updates instead of duplicating
  source_deck_id text not null check (char_length(source_deck_id) <= 64),
  author_name text check (char_length(author_name) between 1 and 60),
  course_code text not null check (course_code ~ '^[A-Z]{2,5}[0-9]{3}$'),
  course_name text not null check (char_length(course_name) between 1 and 120),
  title text not null check (char_length(title) between 1 and 80),
  -- [{ "id", "front", "back" }, …]
  cards jsonb not null check (
    jsonb_typeof(cards) = 'array' and jsonb_array_length(cards) between 1 and 1000 and pg_column_size(cards) < 600000
  ),
  card_count int generated always as (jsonb_array_length(cards)) stored,
  -- goes up each time the cards or title change, so savers can be offered the update
  version int not null default 1,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (char_length(review_note) <= 300),
  saves int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  unique (owner_id, source_deck_id)
);
create index if not exists shared_decks_course on public.shared_decks (course_code, status);
alter table public.shared_decks enable row level security;

-- Past questions, by course code. Multiple choice (2–5 options, one correct) or a written answer.
create table if not exists public.shared_questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text check (char_length(author_name) between 1 and 60),
  course_code text not null check (course_code ~ '^[A-Z]{2,5}[0-9]{3}$'),
  course_name text not null check (char_length(course_name) between 1 and 120),
  question text not null check (char_length(question) between 1 and 2000),
  options jsonb,
  correct int,
  -- the answer, or the explanation for a multiple-choice question
  answer text check (char_length(answer) <= 4000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (char_length(review_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  check (
    (options is null and correct is null)
    or (
      jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 5
      and correct >= 0 and correct < jsonb_array_length(options)
    )
  )
);
create index if not exists shared_questions_course on public.shared_questions (course_code, status);
create index if not exists shared_questions_owner on public.shared_questions (owner_id);
alter table public.shared_questions enable row level security;

-- Who saved which deck (each student counts once).
create table if not exists public.deck_saves (
  deck_id uuid not null references public.shared_decks (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (deck_id, user_id)
);
create index if not exists deck_saves_user on public.deck_saves (user_id);
alter table public.deck_saves enable row level security;

-- Guard: students can't approve their own work or fake save counts.
-- New items always start as pending. Edits to an approved item stay live (the admin's choice);
-- editing a rejected item sends it back for review. Only the admin changes the status.
-- Server-side code (the save counter, the dashboard) isn't the "authenticated" role and skips this.
create or replace function public.guard_shared()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  admin boolean := public.is_admin();
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.review_note := null;
    new.approved_at := null;
    new.created_at := now();
    if tg_table_name = 'shared_decks' then
      new.version := 1;
      new.saves := 0;
    end if;
  else
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    if not admin then
      if old.status = 'rejected' then
        new.status := 'pending';
        new.review_note := null;
      else
        new.status := old.status;
        new.review_note := old.review_note;
      end if;
    end if;
    if new.status = 'approved' and old.status <> 'approved' then
      new.approved_at := now();
    elsif new.status <> 'approved' then
      new.approved_at := null;
    else
      new.approved_at := old.approved_at;
    end if;
    if tg_table_name = 'shared_decks' then
      new.saves := old.saves;
      new.source_deck_id := old.source_deck_id;
      new.version := old.version
        + case when new.cards is distinct from old.cards or new.title is distinct from old.title then 1 else 0 end;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_shared on public.shared_decks;
create trigger guard_shared before insert or update on public.shared_decks
  for each row execute function public.guard_shared();
drop trigger if exists guard_shared on public.shared_questions;
create trigger guard_shared before insert or update on public.shared_questions
  for each row execute function public.guard_shared();

-- Counts a save (runs as the table owner, so it can bump the count).
create or replace function public.count_deck_save()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.shared_decks set saves = saves + 1 where id = new.deck_id;
  return new;
end;
$$;
revoke all on function public.count_deck_save() from public, anon, authenticated;

drop trigger if exists count_deck_save on public.deck_saves;
create trigger count_deck_save after insert on public.deck_saves
  for each row execute function public.count_deck_save();

-- Policies. Signed-in students see approved items and their own; the admin sees everything.
drop policy if exists "Shared decks: read" on public.shared_decks;
create policy "Shared decks: read" on public.shared_decks for select to authenticated
  using (status = 'approved' or owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Shared decks: add own" on public.shared_decks;
create policy "Shared decks: add own" on public.shared_decks for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists "Shared decks: change own or admin" on public.shared_decks;
create policy "Shared decks: change own or admin" on public.shared_decks for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()))
  with check (owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Shared decks: delete own or admin" on public.shared_decks;
create policy "Shared decks: delete own or admin" on public.shared_decks for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Questions: read" on public.shared_questions;
create policy "Questions: read" on public.shared_questions for select to authenticated
  using (status = 'approved' or owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Questions: add own" on public.shared_questions;
create policy "Questions: add own" on public.shared_questions for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists "Questions: change own or admin" on public.shared_questions;
create policy "Questions: change own or admin" on public.shared_questions for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()))
  with check (owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Questions: delete own or admin" on public.shared_questions;
create policy "Questions: delete own or admin" on public.shared_questions for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Deck saves: read own" on public.deck_saves;
create policy "Deck saves: read own" on public.deck_saves for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "Deck saves: add own" on public.deck_saves;
create policy "Deck saves: add own" on public.deck_saves for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.shared_decks d where d.id = deck_id and d.status = 'approved' and d.owner_id <> (select auth.uid()))
  );
