-- Chat: a question-and-answer board per course code, where students help each other.
-- Posts are a question (with up to 4 photos) or a remembered past-exam question (optionally multiple choice).
-- Replies are one flat list under a post. Everything is live at once; 3 reports from different students
-- hide a post or reply until the admin looks at it.
--
-- Anonymity: who wrote what is kept in separate owner tables that only the author (and the admin) can read,
-- so classmates can't link an anonymous post to its author, not even through ids.
-- Needs schema.sql and class-sharing.sql (for public.admins / public.is_admin()). Safe to run again.

-- ---------- photos ----------
-- Public bucket with unguessable file names at the top level (no user ids in paths).
-- Nobody can list other people's photos; each student can list and delete only their own
-- (so deleting any account never touches anyone else's photos).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-photos', 'chat-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Chat photos: add" on storage.objects;
create policy "Chat photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-photos' and position('/' in name) = 0);
drop policy if exists "Chat photos: see own" on storage.objects;
create policy "Chat photos: see own" on storage.objects for select to authenticated
  using (bucket_id = 'chat-photos' and owner_id = (select auth.uid())::text);
drop policy if exists "Chat photos: delete own or admin" on storage.objects;
drop policy if exists "Chat photos: delete own" on storage.objects;
create policy "Chat photos: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-photos' and owner_id = (select auth.uid())::text);

-- ---------- tables ----------
create table if not exists public.chat_posts (
  id uuid primary key default gen_random_uuid(),
  course_code text not null check (course_code ~ '^[A-Z]{2,5}[0-9]{3}$'),
  course_name text not null check (char_length(course_name) between 1 and 120),
  kind text not null default 'question' check (kind in ('question', 'exam')),
  body text not null default '' check (char_length(body) <= 4000),
  -- public file names in the chat-photos bucket
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 4),
  options jsonb,
  correct int,
  -- the answer or explanation, for a past-exam question
  answer text check (char_length(answer) <= 4000),
  -- null = posted anonymously
  author_name text check (char_length(author_name) between 1 and 60),
  deleted boolean not null default false,
  hidden boolean not null default false,
  reply_count int not null default 0,
  last_reply_at timestamptz,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check (deleted or char_length(body) >= 1),
  check (kind = 'exam' or options is null),
  check (
    (options is null and correct is null)
    or (
      jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 5
      and correct >= 0 and correct < jsonb_array_length(options)
    )
  )
);
create index if not exists chat_posts_course on public.chat_posts (course_code, created_at desc);
alter table public.chat_posts enable row level security;

create table if not exists public.chat_post_owners (
  post_id uuid primary key references public.chat_posts (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade
);
create index if not exists chat_post_owners_owner on public.chat_post_owners (owner_id);
alter table public.chat_post_owners enable row level security;

create table if not exists public.chat_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.chat_posts (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 4),
  author_name text check (char_length(author_name) between 1 and 60),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check (char_length(body) >= 1 or jsonb_array_length(photos) >= 1)
);
create index if not exists chat_replies_post on public.chat_replies (post_id, created_at);
alter table public.chat_replies enable row level security;

create table if not exists public.chat_reply_owners (
  reply_id uuid primary key references public.chat_replies (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade
);
create index if not exists chat_reply_owners_owner on public.chat_reply_owners (owner_id);
alter table public.chat_reply_owners enable row level security;

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.chat_posts (id) on delete cascade,
  reply_id uuid references public.chat_replies (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, reply_id) = 1),
  unique nulls not distinct (post_id, reply_id, reporter_id)
);
create index if not exists chat_reports_post on public.chat_reports (post_id);
create index if not exists chat_reports_reply on public.chat_reports (reply_id);
create index if not exists chat_reports_reporter on public.chat_reports (reporter_id);
alter table public.chat_reports enable row level security;

-- ---------- guards ----------
-- What students can't do from the app: change counts, un-hide, edit a deleted post, or swap the author.
-- Server-side code (counters, the dashboard) isn't the "authenticated" role and skips this.
create or replace function public.guard_chat_post()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.deleted := false;
    new.hidden := false;
    new.reply_count := 0;
    new.last_reply_at := null;
    new.created_at := now();
    new.edited_at := null;
    return new;
  end if;

  new.id := old.id;
  new.course_code := old.course_code;
  new.course_name := old.course_name;
  new.kind := old.kind;
  new.author_name := old.author_name;
  new.reply_count := old.reply_count;
  new.last_reply_at := old.last_reply_at;
  new.created_at := old.created_at;
  if not public.is_admin() then
    new.hidden := old.hidden;
  end if;
  if old.deleted then
    -- a deleted post stays deleted and empty
    new.deleted := true;
    new.body := old.body;
    new.photos := old.photos;
    new.options := old.options;
    new.correct := old.correct;
    new.answer := old.answer;
    new.edited_at := old.edited_at;
  elsif new.deleted then
    -- deleting erases the content; the replies stay under "[deleted]"
    new.body := '';
    new.photos := '[]';
    new.options := null;
    new.correct := null;
    new.answer := null;
    new.author_name := null;
  elsif (new.body, new.photos, new.options, new.correct, new.answer) is distinct from (old.body, old.photos, old.options, old.correct, old.answer) then
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;
  return new;
end;
$$;

create or replace function public.guard_chat_reply()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.chat_posts p where p.id = new.post_id and not p.deleted and not p.hidden) then
      raise exception 'This post can''t take replies';
    end if;
    new.hidden := false;
    new.created_at := now();
    new.edited_at := null;
    return new;
  end if;
  new.id := old.id;
  new.post_id := old.post_id;
  new.author_name := old.author_name;
  new.created_at := old.created_at;
  if not public.is_admin() then
    new.hidden := old.hidden;
  end if;
  new.edited_at := case when (new.body, new.photos) is distinct from (old.body, old.photos) then now() else old.edited_at end;
  return new;
end;
$$;

drop trigger if exists guard_chat_post on public.chat_posts;
create trigger guard_chat_post before insert or update on public.chat_posts
  for each row execute function public.guard_chat_post();
drop trigger if exists guard_chat_reply on public.chat_replies;
create trigger guard_chat_reply before insert or update on public.chat_replies
  for each row execute function public.guard_chat_reply();

-- ---------- owners ----------
-- The author of each post and reply, recorded by the database (never sent by the app).
create or replace function public.record_chat_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_table_name = 'chat_posts' then
    insert into public.chat_post_owners (post_id, owner_id) values (new.id, auth.uid());
  else
    insert into public.chat_reply_owners (reply_id, owner_id) values (new.id, auth.uid());
  end if;
  return new;
end;
$$;
revoke all on function public.record_chat_owner() from public, anon, authenticated;

drop trigger if exists record_chat_owner on public.chat_posts;
create trigger record_chat_owner after insert on public.chat_posts
  for each row execute function public.record_chat_owner();
drop trigger if exists record_chat_owner on public.chat_replies;
create trigger record_chat_owner after insert on public.chat_replies
  for each row execute function public.record_chat_owner();

-- Deleting an account: its posts become "[deleted]" (others' replies stay), its replies go.
create or replace function public.chat_owner_gone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'chat_post_owners' then
    update public.chat_posts
      set deleted = true, body = '', photos = '[]', options = null, correct = null, answer = null, author_name = null
      where id = old.post_id;
  else
    delete from public.chat_replies where id = old.reply_id;
  end if;
  return old;
end;
$$;
revoke all on function public.chat_owner_gone() from public, anon, authenticated;

drop trigger if exists chat_owner_gone on public.chat_post_owners;
create trigger chat_owner_gone after delete on public.chat_post_owners
  for each row execute function public.chat_owner_gone();
drop trigger if exists chat_owner_gone on public.chat_reply_owners;
create trigger chat_owner_gone after delete on public.chat_reply_owners
  for each row execute function public.chat_owner_gone();

-- ---------- reply counts and alerts ----------
create or replace function public.chat_reply_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pid uuid := coalesce(new.post_id, old.post_id);
begin
  update public.chat_posts p
    set reply_count = (select count(*) from public.chat_replies r where r.post_id = pid),
        last_reply_at = (select max(r.created_at) from public.chat_replies r where r.post_id = pid)
    where p.id = pid;
  -- a new reply: ask the push function to alert the asker and the others in the thread
  if tg_op = 'INSERT' then
    begin
      perform net.http_post(
        url := 'https://rylqekyltalygkifvzkw.supabase.co/functions/v1/send-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (select value from private.app_secrets where key = 'cron_secret')
        ),
        body := jsonb_build_object('action', 'reply', 'reply_id', new.id),
        timeout_milliseconds := 10000
      );
    exception when others then
      -- alerts are a nice-to-have: never block the reply
      null;
    end;
  end if;
  return null;
end;
$$;
revoke all on function public.chat_reply_changed() from public, anon, authenticated;

drop trigger if exists chat_reply_changed on public.chat_replies;
create trigger chat_reply_changed after insert or delete on public.chat_replies
  for each row execute function public.chat_reply_changed();

-- ---------- reports ----------
-- 3 reports from different students hide the post or reply until the admin restores it.
create or replace function public.chat_report_added()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.post_id is not null then
    if (select count(*) from public.chat_reports where post_id = new.post_id) >= 3 then
      update public.chat_posts set hidden = true where id = new.post_id;
    end if;
  elsif (select count(*) from public.chat_reports where reply_id = new.reply_id) >= 3 then
    update public.chat_replies set hidden = true where id = new.reply_id;
  end if;
  return null;
end;
$$;
revoke all on function public.chat_report_added() from public, anon, authenticated;

drop trigger if exists chat_report_added on public.chat_reports;
create trigger chat_report_added after insert on public.chat_reports
  for each row execute function public.chat_report_added();

-- Admin: show a reported post or reply again and clear its reports.
create or replace function public.chat_restore(p_post uuid default null, p_reply uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_post is not null then
    update public.chat_posts set hidden = false where id = p_post;
    delete from public.chat_reports where post_id = p_post;
  end if;
  if p_reply is not null then
    update public.chat_replies set hidden = false where id = p_reply;
    delete from public.chat_reports where reply_id = p_reply;
  end if;
end;
$$;
revoke all on function public.chat_restore(uuid, uuid) from public, anon;
grant execute on function public.chat_restore(uuid, uuid) to authenticated;

-- Admin: who wrote a post or reply (also when it was posted anonymously).
create or replace function public.chat_author(p_post uuid default null, p_reply uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_post is not null then
    select owner_id into uid from public.chat_post_owners where post_id = p_post;
  else
    select owner_id into uid from public.chat_reply_owners where reply_id = p_reply;
  end if;
  if uid is null then
    return null;
  end if;
  return jsonb_build_object(
    'name', (select value ->> 'name' from public.user_data where user_id = uid and key = 'profile'),
    'email', (select email from auth.users where id = uid)
  );
end;
$$;
revoke all on function public.chat_author(uuid, uuid) from public, anon;
grant execute on function public.chat_author(uuid, uuid) to authenticated;

-- ---------- reading helpers (run as the student, so the policies apply) ----------
-- Threads the student started or replied in, for the unread dots.
create or replace function public.my_chat_threads()
returns table (post_id uuid, course_code text, body text, kind text, deleted boolean, reply_count int, last_reply_at timestamptz, created_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.course_code, p.body, p.kind, p.deleted, p.reply_count, p.last_reply_at, p.created_at
  from public.chat_posts p
  where p.id in (
    select o.post_id from public.chat_post_owners o where o.owner_id = (select auth.uid())
    union
    select r.post_id from public.chat_replies r join public.chat_reply_owners o on o.reply_id = r.id where o.owner_id = (select auth.uid())
  )
  order by coalesce(p.last_reply_at, p.created_at) desc
  limit 50;
$$;

-- Posts and last activity per course, for the course list.
create or replace function public.chat_course_stats()
returns table (course_code text, posts bigint, last_activity timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.course_code, count(*), max(coalesce(p.last_reply_at, p.created_at))
  from public.chat_posts p
  where not p.deleted or p.reply_count > 0
  group by p.course_code;
$$;

-- ---------- policies ----------
drop policy if exists "Chat posts: read" on public.chat_posts;
create policy "Chat posts: read" on public.chat_posts for select to authenticated
  using (
    not hidden
    or exists (select 1 from public.chat_post_owners o where o.post_id = chat_posts.id and o.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );
drop policy if exists "Chat posts: add" on public.chat_posts;
create policy "Chat posts: add" on public.chat_posts for insert to authenticated
  with check ((select auth.uid()) is not null);
drop policy if exists "Chat posts: change own or admin" on public.chat_posts;
create policy "Chat posts: change own or admin" on public.chat_posts for update to authenticated
  using (
    exists (select 1 from public.chat_post_owners o where o.post_id = chat_posts.id and o.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );

drop policy if exists "Chat replies: read" on public.chat_replies;
create policy "Chat replies: read" on public.chat_replies for select to authenticated
  using (
    not hidden
    or exists (select 1 from public.chat_reply_owners o where o.reply_id = chat_replies.id and o.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );
drop policy if exists "Chat replies: add" on public.chat_replies;
create policy "Chat replies: add" on public.chat_replies for insert to authenticated
  with check ((select auth.uid()) is not null);
drop policy if exists "Chat replies: change own or admin" on public.chat_replies;
create policy "Chat replies: change own or admin" on public.chat_replies for update to authenticated
  using (
    exists (select 1 from public.chat_reply_owners o where o.reply_id = chat_replies.id and o.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );
drop policy if exists "Chat replies: delete own or admin" on public.chat_replies;
create policy "Chat replies: delete own or admin" on public.chat_replies for delete to authenticated
  using (
    exists (select 1 from public.chat_reply_owners o where o.reply_id = chat_replies.id and o.owner_id = (select auth.uid()))
    or (select public.is_admin())
  );

drop policy if exists "Chat post owners: own or admin" on public.chat_post_owners;
create policy "Chat post owners: own or admin" on public.chat_post_owners for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Chat reply owners: own or admin" on public.chat_reply_owners;
create policy "Chat reply owners: own or admin" on public.chat_reply_owners for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Chat reports: add own" on public.chat_reports;
create policy "Chat reports: add own" on public.chat_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
drop policy if exists "Chat reports: admin reads" on public.chat_reports;
create policy "Chat reports: admin reads" on public.chat_reports for select to authenticated
  using ((select public.is_admin()));

-- live updates in an open thread
do $$
begin
  alter publication supabase_realtime add table public.chat_replies;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.chat_posts;
exception when duplicate_object then null;
end $$;
