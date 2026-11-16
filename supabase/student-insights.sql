-- Student insights for the admin: each student's courses and marks, and how long they use the app.
-- Run after admin-tools.sql. Safe to run again. The privacy page says the admin can see this.

-- Time in the app: seconds per student per day (Beirut time). Nothing about what they did.
create table if not exists public.app_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  seconds integer not null default 0 check (seconds >= 0),
  primary key (user_id, day)
);
alter table public.app_usage enable row level security;
-- no policies: the app only reaches this table through the two functions below

-- The app calls this about once a minute while it's open and on screen.
-- It can only add a little time, and only to the signed-in student's own row.
create or replace function public.track_usage(p_seconds integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  insert into public.app_usage (user_id, day, seconds)
  values (me, (now() at time zone 'Asia/Beirut')::date, least(greatest(coalesce(p_seconds, 0), 0), 120))
  on conflict (user_id, day) do update
    set seconds = least(public.app_usage.seconds + excluded.seconds, 86400);
end;
$$;
revoke all on function public.track_usage(integer) from public, anon;
grant execute on function public.track_usage(integer) to authenticated;

-- The student list, now with time in the app (total and last 7 days) and how many courses they set up.
drop function if exists public.admin_students(text, int, int);
create or replace function public.admin_students(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, name text, email text, year int, joined timestamptz, last_active timestamptz,
  questions bigint, replies bigint, messages bigint, muted boolean, muted_until timestamptz, mute_reason text, is_admin boolean,
  courses int, seconds_total bigint, seconds_week bigint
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
    exists (select 1 from public.admins a where a.user_id = u.id),
    coalesce((
      select sum(jsonb_array_length(coalesce(s -> 'courses', '[]'::jsonb)))::int
      from public.user_data sd, jsonb_array_elements(case when jsonb_typeof(sd.value) = 'array' then sd.value else '[]'::jsonb end) s
      where sd.user_id = u.id and sd.key = 'semesters'
    ), 0),
    coalesce((select sum(au.seconds) from public.app_usage au where au.user_id = u.id), 0)::bigint,
    coalesce((select sum(au.seconds) from public.app_usage au where au.user_id = u.id and au.day > (now() at time zone 'Asia/Beirut')::date - 7), 0)::bigint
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

-- One student in detail: their semesters (courses and marks) and their time in the app, day by day.
create or replace function public.admin_student_detail(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Beirut')::date;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  return jsonb_build_object(
    'semesters', coalesce((
      select case when jsonb_typeof(value) = 'array' then value else '[]'::jsonb end
      from public.user_data where user_id = p_user and key = 'semesters'
    ), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', to_char(g.day, 'YYYY-MM-DD'), 'seconds', coalesce(au.seconds, 0)) order by g.day)
      from generate_series(today - 29, today, interval '1 day') as g(day)
      left join public.app_usage au on au.user_id = p_user and au.day = g.day::date
    ), '[]'::jsonb),
    'days_active', (select count(*) from public.app_usage where user_id = p_user and seconds >= 60),
    'seconds_total', coalesce((select sum(seconds) from public.app_usage where user_id = p_user), 0)
  );
end;
$$;
revoke all on function public.admin_student_detail(uuid) from public, anon;
grant execute on function public.admin_student_detail(uuid) to authenticated;
