-- Admin tools: Chat mutes, announcements, and the numbers and student list for the admin page.
-- Every admin function checks public.is_admin() first, so students can never call them.
-- What the admin can see: names, emails, years, join dates, last activity and Chat post counts.
-- Never anyone's grades, notes, files, exams or plans.
-- Run after admin.sql, chat.sql and chat-live.sql. Safe to run again.

-- ---------- Chat mutes ----------
create table if not exists public.chat_mutes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- null = until the admin unmutes
  until timestamptz,
  reason text check (char_length(reason) <= 300),
  created_at timestamptz not null default now()
);
alter table public.chat_mutes enable row level security;

drop policy if exists "Chat mutes: see own or admin" on public.chat_mutes;
create policy "Chat mutes: see own or admin" on public.chat_mutes for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Muted students can still read Chat; they just can't post until the mute ends.
create or replace function public.chat_mute_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  m record;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  select until, reason into m from public.chat_mutes where user_id = auth.uid() and (until is null or until > now());
  if found then
    raise exception 'muted';
  end if;
  return new;
end;
$$;

drop trigger if exists chat_mute_check on public.chat_posts;
create trigger chat_mute_check before insert on public.chat_posts for each row execute function public.chat_mute_check();
drop trigger if exists chat_mute_check on public.chat_replies;
create trigger chat_mute_check before insert on public.chat_replies for each row execute function public.chat_mute_check();
drop trigger if exists chat_mute_check on public.chat_messages;
create trigger chat_mute_check before insert on public.chat_messages for each row execute function public.chat_mute_check();

-- ---------- Announcements ----------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(body) between 1 and 500),
  -- null = shows until removed
  ends_at timestamptz,
  push boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists announcements_recent on public.announcements (created_at desc);
alter table public.announcements enable row level security;

drop policy if exists "Announcements: read current" on public.announcements;
create policy "Announcements: read current" on public.announcements for select to authenticated
  using (ends_at is null or ends_at > now() or (select public.is_admin()));
drop policy if exists "Announcements: admin adds" on public.announcements;
create policy "Announcements: admin adds" on public.announcements for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists "Announcements: admin changes" on public.announcements;
create policy "Announcements: admin changes" on public.announcements for update to authenticated
  using ((select public.is_admin()));
drop policy if exists "Announcements: admin deletes" on public.announcements;
create policy "Announcements: admin deletes" on public.announcements for delete to authenticated
  using ((select public.is_admin()));

-- ---------- Admin: overview ----------
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  with active as (
    select user_id, max(updated_at) as last from public.user_data group by user_id
  ),
  days as (
    select generate_series((now() at time zone 'Asia/Beirut')::date - 29, (now() at time zone 'Asia/Beirut')::date, interval '1 day')::date as day
  ),
  chat_days as (
    select generate_series((now() at time zone 'Asia/Beirut')::date - 13, (now() at time zone 'Asia/Beirut')::date, interval '1 day')::date as day
  )
  select jsonb_build_object(
    'students', (select count(*) from auth.users),
    'new_week', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'active_today', (select count(*) from active where last > now() - interval '1 day'),
    'active_week', (select count(*) from active where last > now() - interval '7 days'),
    'signups', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'count', (
        select count(*) from auth.users u where (u.created_at at time zone 'Asia/Beirut')::date = d.day
      )) order by d.day), '[]'::jsonb) from days d
    ),
    'chat', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'questions', (select count(*) from public.chat_posts p where (p.created_at at time zone 'Asia/Beirut')::date = d.day),
        'replies', (select count(*) from public.chat_replies r where (r.created_at at time zone 'Asia/Beirut')::date = d.day),
        'messages', (select count(*) from public.chat_messages m where (m.created_at at time zone 'Asia/Beirut')::date = d.day)
      ) order by d.day), '[]'::jsonb) from chat_days d
    ),
    'busiest', (
      select coalesce(jsonb_agg(jsonb_build_object('course_code', c.course_code, 'count', c.n) order by c.n desc), '[]'::jsonb)
      from (
        select course_code, count(*) as n from (
          select course_code from public.chat_posts where created_at > now() - interval '7 days'
          union all
          select p.course_code from public.chat_replies r join public.chat_posts p on p.id = r.post_id where r.created_at > now() - interval '7 days'
          union all
          select course_code from public.chat_messages where created_at > now() - interval '7 days'
        ) x group by course_code order by count(*) desc limit 5
      ) c
    ),
    'reports', (select count(*) from public.chat_reports),
    'muted', (select count(*) from public.chat_mutes where until is null or until > now())
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- ---------- Admin: students ----------
create or replace function public.admin_students(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, name text, email text, year int, joined timestamptz, last_active timestamptz,
  questions bigint, replies bigint, messages bigint, muted boolean, muted_until timestamptz, mute_reason text, is_admin boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  return query
  select
    u.id,
    nullif(trim(pr.value ->> 'name'), ''),
    u.email::text,
    case when (pr.value ->> 'year') ~ '^[0-9]+$' then (pr.value ->> 'year')::int end,
    u.created_at,
    (select max(d.updated_at) from public.user_data d where d.user_id = u.id),
    (select count(*) from public.chat_post_owners o where o.owner_id = u.id),
    (select count(*) from public.chat_reply_owners o where o.owner_id = u.id),
    (select count(*) from public.chat_messages m where m.owner_id = u.id),
    (mu.user_id is not null and (mu.until is null or mu.until > now())),
    mu.until,
    mu.reason,
    exists (select 1 from public.admins a where a.user_id = u.id)
  from auth.users u
  left join public.user_data pr on pr.user_id = u.id and pr.key = 'profile'
  left join public.chat_mutes mu on mu.user_id = u.id
  where p_search is null or p_search = ''
     or u.email ilike '%' || p_search || '%'
     or (pr.value ->> 'name') ilike '%' || p_search || '%'
  order by (select max(d.updated_at) from public.user_data d where d.user_id = u.id) desc nulls last, u.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;
revoke all on function public.admin_students(text, int, int) from public, anon;
grant execute on function public.admin_students(text, int, int) to authenticated;

-- Mute a student from posting in Chat (null until = until unmuted). The admin can't be muted.
create or replace function public.admin_mute(p_user uuid, p_until timestamptz default null, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'The admin can''t be muted';
  end if;
  insert into public.chat_mutes (user_id, until, reason, created_at)
  values (p_user, p_until, nullif(left(trim(p_reason), 300), ''), now())
  on conflict (user_id) do update set until = excluded.until, reason = excluded.reason, created_at = excluded.created_at;
end;
$$;
revoke all on function public.admin_mute(uuid, timestamptz, text) from public, anon;
grant execute on function public.admin_mute(uuid, timestamptz, text) to authenticated;

create or replace function public.admin_unmute(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  delete from public.chat_mutes where user_id = p_user;
end;
$$;
revoke all on function public.admin_unmute(uuid) from public, anon;
grant execute on function public.admin_unmute(uuid) to authenticated;
