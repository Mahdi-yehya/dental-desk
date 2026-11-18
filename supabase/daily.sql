-- Question of the day: one hard general dentistry question a day for every student, a streak of
-- days in a row answered, and a streak leaderboard. Students only reach these tables through the
-- functions below, which keep the answer hidden until they've picked. Questions are loaded from
-- supabase/quiz-content/daily-*.json. Safe to run again.
create table if not exists public.daily_questions (
  day date primary key,
  topic text,
  q text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  answer int not null,
  why text
);
alter table public.daily_questions enable row level security;

create table if not exists public.daily_answers (
  day date not null references public.daily_questions (day) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  picked int not null,
  correct boolean not null,
  answered_at timestamptz not null default now(),
  primary key (day, user_id)
);
alter table public.daily_answers enable row level security;
create index if not exists daily_answers_user_idx on public.daily_answers (user_id);

create or replace function private.beirut_today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Beirut')::date $$;

-- Days in a row answered, counting back from the latest question day; an unanswered today doesn't break it.
create or replace function private.daily_streak(p_user uuid)
returns int language plpgsql stable security definer set search_path = '' as $$
declare d record; n int := 0; today date := private.beirut_today();
begin
  for d in
    select q.day, exists (select 1 from public.daily_answers a where a.day = q.day and a.user_id = p_user) as done
    from public.daily_questions q where q.day <= today order by q.day desc
  loop
    if d.done then n := n + 1; elsif d.day = today then continue; else exit; end if;
  end loop;
  return n;
end;
$$;

create or replace function public.daily_today()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); q public.daily_questions; a public.daily_answers;
begin
  if me is null then return null; end if;
  select * into q from public.daily_questions where day = private.beirut_today();
  if not found then return null; end if;
  select * into a from public.daily_answers where day = q.day and user_id = me;
  return jsonb_build_object(
    'day', q.day, 'topic', q.topic, 'q', q.q, 'options', q.options,
    'picked', a.picked,
    'answer', case when a.picked is not null then q.answer end,
    'why', case when a.picked is not null then q.why end,
    'streak', private.daily_streak(me),
    'answered', (select count(*) from public.daily_answers x where x.user_id = me),
    'correct', (select count(*) from public.daily_answers x where x.user_id = me and x.correct),
    'today_players', (select count(*) from public.daily_answers x where x.day = q.day),
    'today_right', (select count(*) from public.daily_answers x where x.day = q.day and x.correct)
  );
end;
$$;

create or replace function public.daily_answer(p_pick int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); q public.daily_questions;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select * into q from public.daily_questions where day = private.beirut_today();
  if not found then raise exception 'No question today'; end if;
  if p_pick is null or p_pick < 0 or p_pick >= jsonb_array_length(q.options) then raise exception 'Pick an answer'; end if;
  insert into public.daily_answers (day, user_id, picked, correct) values (q.day, me, p_pick, p_pick = q.answer) on conflict do nothing;
  return public.daily_today();
end;
$$;

create or replace function public.daily_board()
returns table (rank bigint, name text, streak int, correct bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with players as (
    select a.user_id, private.daily_streak(a.user_id) as streak, count(*) filter (where a.correct) as correct
    from public.daily_answers a group by a.user_id
  ), ranked as (
    select rank() over (order by p.streak desc, p.correct desc) as rank, private.student_name(p.user_id) as name,
      p.streak, p.correct, p.user_id = (select auth.uid()) as is_me
    from players p where p.streak > 0
  )
  select * from ranked where (select auth.uid()) is not null and (rank <= 10 or is_me) order by rank
$$;

-- The admin's view: every day so far, who answered, what they picked, right or not.
create or replace function public.admin_daily()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'day', q.day, 'topic', q.topic, 'q', q.q, 'options', q.options, 'answer', q.answer,
      'players', (select count(*) from public.daily_answers a where a.day = q.day),
      'right', (select count(*) from public.daily_answers a where a.day = q.day and a.correct),
      'answers', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', private.student_name(a.user_id), 'email', u.email, 'picked', a.picked, 'correct', a.correct,
          'answered_at', a.answered_at, 'streak', private.daily_streak(a.user_id)
        ) order by a.answered_at)
        from public.daily_answers a join auth.users u on u.id = a.user_id where a.day = q.day
      ), '[]'::jsonb)
    ) order by q.day desc)
    from public.daily_questions q where q.day <= private.beirut_today()
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.daily_today() from public, anon;
revoke all on function public.daily_answer(int) from public, anon;
revoke all on function public.daily_board() from public, anon;
revoke all on function public.admin_daily() from public, anon;
grant execute on function public.daily_today() to authenticated;
grant execute on function public.daily_answer(int) to authenticated;
grant execute on function public.daily_board() to authenticated;
grant execute on function public.admin_daily() to authenticated;
revoke all on function private.daily_streak(uuid) from public, anon, authenticated;
