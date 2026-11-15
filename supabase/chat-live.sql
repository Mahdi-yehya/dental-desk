-- Chat, part 2: past-exam posts removed, and a live chat room per course.
-- Run after chat.sql. Safe to run again.

-- ---------- Questions only (no more past-exam posts) ----------
delete from public.chat_posts where kind = 'exam';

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
    new.edited_at := old.edited_at;
  elsif new.deleted then
    -- deleting erases the content; the replies stay under "[deleted]"
    new.body := '';
    new.photos := '[]';
    new.author_name := null;
  elsif (new.body, new.photos) is distinct from (old.body, old.photos) then
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;
  return new;
end;
$$;

create or replace function public.chat_owner_gone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'chat_post_owners' then
    update public.chat_posts set deleted = true, body = '', photos = '[]', author_name = null where id = old.post_id;
  else
    delete from public.chat_replies where id = old.reply_id;
  end if;
  return old;
end;
$$;
revoke all on function public.chat_owner_gone() from public, anon, authenticated;

drop function if exists public.my_chat_threads();
create function public.my_chat_threads()
returns table (post_id uuid, course_code text, body text, deleted boolean, reply_count int, last_reply_at timestamptz, created_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.course_code, p.body, p.deleted, p.reply_count, p.last_reply_at, p.created_at
  from public.chat_posts p
  where p.id in (
    select o.post_id from public.chat_post_owners o where o.owner_id = (select auth.uid())
    union
    select r.post_id from public.chat_replies r join public.chat_reply_owners o on o.reply_id = r.id where o.owner_id = (select auth.uid())
  )
  order by coalesce(p.last_reply_at, p.created_at) desc
  limit 50;
$$;

alter table public.chat_posts drop column if exists kind;
alter table public.chat_posts drop column if exists options;
alter table public.chat_posts drop column if exists correct;
alter table public.chat_posts drop column if exists answer;

-- ---------- Live chat: one room per course ----------
-- Names only (no anonymous messages), so the author is kept on the message itself.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  course_code text not null check (course_code ~ '^[A-Z]{2,5}[0-9]{3}$'),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 60),
  body text not null default '' check (char_length(body) <= 2000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 4),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check (char_length(body) >= 1 or jsonb_array_length(photos) >= 1)
);
create index if not exists chat_messages_room on public.chat_messages (course_code, created_at desc);
create index if not exists chat_messages_owner on public.chat_messages (owner_id);
alter table public.chat_messages enable row level security;

-- The name comes from the student's profile (not from the app), and a burst of messages is slowed down.
create or replace function public.guard_chat_message()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  who text;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select nullif(trim(value ->> 'name'), '') into who from public.user_data where user_id = auth.uid() and key = 'profile';
    if who is null then
      raise exception 'Add your name in Settings before chatting';
    end if;
    if (select count(*) from public.chat_messages m where m.owner_id = auth.uid() and m.created_at > now() - interval '1 minute') >= 20 then
      raise exception 'Slow down a little';
    end if;
    new.owner_id := auth.uid();
    new.author_name := left(who, 60);
    new.hidden := false;
    new.created_at := now();
    return new;
  end if;
  -- only the admin changes a message (to hide or show it again)
  if not public.is_admin() then
    raise exception 'Messages can''t be edited';
  end if;
  new.id := old.id;
  new.course_code := old.course_code;
  new.owner_id := old.owner_id;
  new.author_name := old.author_name;
  new.body := old.body;
  new.photos := old.photos;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists guard_chat_message on public.chat_messages;
create trigger guard_chat_message before insert or update on public.chat_messages
  for each row execute function public.guard_chat_message();

drop policy if exists "Chat messages: read" on public.chat_messages;
create policy "Chat messages: read" on public.chat_messages for select to authenticated
  using (not hidden or owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Chat messages: add own" on public.chat_messages;
create policy "Chat messages: add own" on public.chat_messages for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists "Chat messages: admin hides" on public.chat_messages;
create policy "Chat messages: admin hides" on public.chat_messages for update to authenticated
  using ((select public.is_admin()));
drop policy if exists "Chat messages: delete own or admin" on public.chat_messages;
create policy "Chat messages: delete own or admin" on public.chat_messages for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

-- Latest message per room, for the unread dots.
create or replace function public.chat_room_stats()
returns table (course_code text, last_message_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.course_code, max(m.created_at) from public.chat_messages m group by m.course_code;
$$;

-- ---------- Reports also cover messages ----------
alter table public.chat_reports add column if not exists message_id uuid references public.chat_messages (id) on delete cascade;
create index if not exists chat_reports_message on public.chat_reports (message_id);
alter table public.chat_reports drop constraint if exists chat_reports_check;
alter table public.chat_reports drop constraint if exists chat_reports_one_target;
alter table public.chat_reports add constraint chat_reports_one_target check (num_nonnulls(post_id, reply_id, message_id) = 1);
alter table public.chat_reports drop constraint if exists chat_reports_post_id_reply_id_reporter_id_key;
drop index if exists public.chat_reports_unique;
create unique index chat_reports_unique on public.chat_reports (coalesce(post_id, reply_id, message_id), reporter_id);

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
  elsif new.reply_id is not null then
    if (select count(*) from public.chat_reports where reply_id = new.reply_id) >= 3 then
      update public.chat_replies set hidden = true where id = new.reply_id;
    end if;
  elsif (select count(*) from public.chat_reports where message_id = new.message_id) >= 3 then
    update public.chat_messages set hidden = true where id = new.message_id;
  end if;
  return null;
end;
$$;
revoke all on function public.chat_report_added() from public, anon, authenticated;

drop function if exists public.chat_restore(uuid, uuid);
create or replace function public.chat_restore(p_post uuid default null, p_reply uuid default null, p_message uuid default null)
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
  if p_message is not null then
    update public.chat_messages set hidden = false where id = p_message;
    delete from public.chat_reports where message_id = p_message;
  end if;
end;
$$;
revoke all on function public.chat_restore(uuid, uuid, uuid) from public, anon;
grant execute on function public.chat_restore(uuid, uuid, uuid) to authenticated;

-- live updates in an open room
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null;
end $$;
