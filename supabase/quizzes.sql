-- Quiz challenges: 10 hard questions before an exam, one try each, a leaderboard with full names.
-- Students only reach these tables through the functions below, which never send the answers
-- before a student has finished, and time every attempt on the server so it can't be faked.
-- Safe to run again.

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null,                    -- "Oral Biology I · Mid 2"
  course_code text,                       -- ORBL223
  course_name text,                       -- Oral Biology I (matches courses typed in by hand, without a code)
  year int,                               -- the year it's meant for (shown as a label)
  -- [{ "q": "...", "options": ["...", "...", "...", "..."], "answer": 2, "why": "..." }]
  questions jsonb not null check (jsonb_typeof(questions) = 'array'),
  time_limit_seconds int not null default 300 check (time_limit_seconds between 30 and 3600),
  opens_at timestamptz not null default now(),
  closes_at timestamptz,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.quizzes enable row level security;

create table if not exists public.quiz_attempts (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  answers jsonb,
  score int,
  seconds numeric(7, 1),
  primary key (quiz_id, user_id)
);
alter table public.quiz_attempts enable row level security;
create index if not exists quiz_attempts_user_idx on public.quiz_attempts (user_id);
-- no policies on either table: only the functions below (and the admin, through SQL) touch them

-- A late submit (timer stopped in the browser, phone left on the page) scores 0.
-- 20 seconds of grace covers a slow network.
create or replace function private.quiz_grace() returns interval language sql immutable set search_path = '' as $$ select interval '20 seconds' $$;

/** The student's name for the leaderboard: the name they gave, else "Student". */
create or replace function private.student_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select nullif(trim(value ->> 'name'), '') from public.user_data where user_id = p_user and key = 'profile'), 'Student')
$$;

/**
 * Published quizzes, newest first, with how many have played, where the student stands, and
 * for_me: whether the card and pop-up show for them (they take the course, matched by code or,
 * for courses typed in by hand, by name; with no courses set up, they're in the quiz's year).
 * Anyone can still open any quiz from the Quiz page.
 */
drop function if exists public.quiz_list();
create function public.quiz_list()
returns table (
  id uuid, title text, course_code text, year int, questions int, time_limit_seconds int,
  opens_at timestamptz, closes_at timestamptz, players bigint,
  my_status text, my_score int, my_seconds numeric, for_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  mine as (
    select upper(nullif(trim(c ->> 'code'), '')) as code, lower(trim(coalesce(c ->> 'name', ''))) as name
    from public.user_data d, me,
      jsonb_array_elements(case when jsonb_typeof(d.value) = 'array' then d.value else '[]'::jsonb end) s,
      jsonb_array_elements(coalesce(s -> 'courses', '[]'::jsonb)) c
    where d.user_id = me.id and d.key = 'semesters'
  ),
  my_year as (
    select case when (value ->> 'year') ~ '^[0-9]+$' then (value ->> 'year')::int end as year
    from public.user_data, me where user_id = me.id and key = 'profile'
  )
  select q.id, q.title, q.course_code, q.year, jsonb_array_length(q.questions), q.time_limit_seconds,
    q.opens_at, q.closes_at,
    (select count(*) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null),
    case
      when a.finished_at is not null then 'done'
      when a.started_at is not null and now() > a.started_at + make_interval(secs => q.time_limit_seconds) + private.quiz_grace() then 'expired'
      when a.started_at is not null then 'started'
      else 'new'
    end,
    a.score, a.seconds,
    coalesce(case
      when q.course_code is null and q.course_name is null and q.year is null then true
      when exists (select 1 from mine where mine.code = upper(q.course_code)) then true
      when q.course_name is not null and exists (
        select 1 from mine
        where mine.code is null and mine.name <> ''
          and mine.name like lower(regexp_replace(trim(q.course_name), '\s+[IVX]+$', '')) || '%'
      ) then true
      when not exists (select 1 from mine) then q.year = (select year from my_year)
      else false
    end, false)
  from public.quizzes q
  left join public.quiz_attempts a on a.quiz_id = q.id and a.user_id = (select auth.uid())
  where q.published and q.opens_at <= now()
  order by q.opens_at desc
$$;

/**
 * Starts (or resumes) the student's one try. The clock starts on the first call and keeps
 * running if they leave. Returns the questions without their answers.
 */
create or replace function public.quiz_start(p_quiz uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  q public.quizzes;
  a public.quiz_attempts;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select * into q from public.quizzes where id = p_quiz and published and opens_at <= now();
  if not found then raise exception 'This quiz isn''t open'; end if;
  if q.closes_at is not null and now() > q.closes_at then raise exception 'This quiz has closed'; end if;

  insert into public.quiz_attempts (quiz_id, user_id) values (p_quiz, me) on conflict do nothing;
  select * into a from public.quiz_attempts where quiz_id = p_quiz and user_id = me;
  if a.finished_at is not null then raise exception 'You already took this quiz'; end if;

  return jsonb_build_object(
    'started_at', a.started_at,
    'deadline', a.started_at + make_interval(secs => q.time_limit_seconds),
    'now', now(),
    'questions', (select jsonb_agg(jsonb_build_object('q', x -> 'q', 'options', x -> 'options') order by i) from jsonb_array_elements(q.questions) with ordinality as t(x, i))
  );
end;
$$;

/**
 * Hands in the answers (an array of option indexes, null for skipped). Scores on the server,
 * then returns the result with every answer and why, and the student's rank.
 */
create or replace function public.quiz_submit(p_quiz uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  q public.quizzes;
  a public.quiz_attempts;
  took numeric;
  late boolean;
  points int := 0;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select * into q from public.quizzes where id = p_quiz;
  select * into a from public.quiz_attempts where quiz_id = p_quiz and user_id = me for update;
  if not found then raise exception 'Start the quiz first'; end if;
  if a.finished_at is not null then raise exception 'You already took this quiz'; end if;

  took := extract(epoch from now() - a.started_at);
  late := took > q.time_limit_seconds + extract(epoch from private.quiz_grace());
  if not late and jsonb_typeof(p_answers) = 'array' then
    select count(*) into points
    from jsonb_array_elements(q.questions) with ordinality as t(x, i)
    where (p_answers -> (i::int - 1)) = (x -> 'answer');
  end if;

  update public.quiz_attempts
  set finished_at = now(), answers = case when jsonb_typeof(p_answers) = 'array' then p_answers else '[]'::jsonb end,
      score = points, seconds = least(took, q.time_limit_seconds)
  where quiz_id = p_quiz and user_id = me;

  return public.quiz_result(p_quiz) || jsonb_build_object('late', late);
end;
$$;

/** A finished student's result: score, rank, and each question with the right answer and why. */
create or replace function public.quiz_result(p_quiz uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  q public.quizzes;
  a public.quiz_attempts;
begin
  select * into q from public.quizzes where id = p_quiz;
  select * into a from public.quiz_attempts where quiz_id = p_quiz and user_id = me;
  if a.finished_at is null then raise exception 'Finish the quiz first'; end if;
  return jsonb_build_object(
    'score', a.score,
    'total', jsonb_array_length(q.questions),
    'seconds', a.seconds,
    'rank', (select count(*) + 1 from public.quiz_attempts o where o.quiz_id = p_quiz and o.finished_at is not null
              and (o.score > a.score or (o.score = a.score and o.seconds < a.seconds))),
    'players', (select count(*) from public.quiz_attempts o where o.quiz_id = p_quiz and o.finished_at is not null),
    'review', (select jsonb_agg(jsonb_build_object('q', x -> 'q', 'options', x -> 'options', 'answer', x -> 'answer', 'why', x -> 'why', 'yours', a.answers -> (i::int - 1)) order by i)
               from jsonb_array_elements(q.questions) with ordinality as t(x, i))
  );
end;
$$;

/** Everyone who finished, best first: score, then fastest. Names are shown in full (the quiz says so before starting). */
create or replace function public.quiz_leaderboard(p_quiz uuid)
returns table (rank bigint, name text, score int, seconds numeric, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select rank() over (order by a.score desc, a.seconds asc), private.student_name(a.user_id), a.score, a.seconds, a.user_id = (select auth.uid())
  from public.quiz_attempts a
  join public.quizzes q on q.id = a.quiz_id and q.published
  where a.quiz_id = p_quiz and a.finished_at is not null and (select auth.uid()) is not null
  order by a.score desc, a.seconds asc
  limit 200
$$;

revoke all on function public.quiz_list() from public, anon;
revoke all on function public.quiz_start(uuid) from public, anon;
revoke all on function public.quiz_submit(uuid, jsonb) from public, anon;
revoke all on function public.quiz_result(uuid) from public, anon;
revoke all on function public.quiz_leaderboard(uuid) from public, anon;
grant execute on function public.quiz_list() to authenticated;
grant execute on function public.quiz_start(uuid) to authenticated;
grant execute on function public.quiz_submit(uuid, jsonb) to authenticated;
grant execute on function public.quiz_result(uuid) to authenticated;
grant execute on function public.quiz_leaderboard(uuid) to authenticated;
revoke all on function private.student_name(uuid) from public, anon, authenticated;

-- Who a quiz is for (the same rule as for_me), for the one-off "a challenge is open" email.
-- Only the server (service role) can call it.
alter table public.quizzes add column if not exists course_name text;
create or replace function public.quiz_audience(p_quiz uuid)
returns table (user_id uuid, played boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (select * from public.quizzes where id = p_quiz),
  courses as (
    select d.user_id, upper(nullif(trim(c ->> 'code'), '')) as code, lower(trim(coalesce(c ->> 'name', ''))) as name
    from public.user_data d,
      jsonb_array_elements(case when jsonb_typeof(d.value) = 'array' then d.value else '[]'::jsonb end) s,
      jsonb_array_elements(coalesce(s -> 'courses', '[]'::jsonb)) c
    where d.key = 'semesters'
  )
  select u.id, exists (select 1 from public.quiz_attempts a where a.quiz_id = q.id and a.user_id = u.id and a.finished_at is not null)
  from auth.users u, q
  where u.email_confirmed_at is not null and (
    exists (select 1 from courses c where c.user_id = u.id and c.code = upper(q.course_code))
    or (q.course_name is not null and exists (
      select 1 from courses c where c.user_id = u.id and c.code is null and c.name <> ''
        and c.name like lower(regexp_replace(trim(q.course_name), '\s+[IVX]+$', '')) || '%'))
    or (not exists (select 1 from courses c where c.user_id = u.id)
        and q.year = (select case when (p.value ->> 'year') ~ '^[0-9]+$' then (p.value ->> 'year')::int end
                      from public.user_data p where p.user_id = u.id and p.key = 'profile'))
  )
$$;
revoke all on function public.quiz_audience(uuid) from public, anon, authenticated;
grant execute on function public.quiz_audience(uuid) to service_role;

-- The admin's view: every quiz with its numbers, and one quiz's full results. Admin only.
create or replace function public.admin_quizzes()
returns table (
  id uuid, title text, course_code text, year int, questions int, time_limit_seconds int,
  opens_at timestamptz, closes_at timestamptz, published boolean,
  invited bigint, played bigint, started bigint, avg_score numeric, best_score int, fastest numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return query
  select q.id, q.title, q.course_code, q.year, jsonb_array_length(q.questions), q.time_limit_seconds,
    q.opens_at, q.closes_at, q.published,
    (select count(*) from public.quiz_audience(q.id)),
    (select count(*) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null),
    -- playing right now: started, not handed in, and still within the time limit
    (select count(*) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is null
       and now() <= a.started_at + make_interval(secs => q.time_limit_seconds) + private.quiz_grace()),
    (select round(avg(a.score), 1) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null),
    (select max(a.score) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null),
    (select min(a.seconds) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null)
  from public.quizzes q
  order by q.opens_at desc;
end;
$$;

create or replace function public.admin_quiz_detail(p_quiz uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q public.quizzes;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into q from public.quizzes where id = p_quiz;
  if not found then raise exception 'No such quiz'; end if;
  return jsonb_build_object(
    'questions', (
      select jsonb_agg(jsonb_build_object(
        'q', x -> 'q', 'options', x -> 'options', 'answer', x -> 'answer',
        'right', (select count(*) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null and a.answers -> (i::int - 1) = x -> 'answer'),
        'picks', (select jsonb_agg((select count(*) from public.quiz_attempts a where a.quiz_id = q.id and a.finished_at is not null and a.answers -> (i::int - 1) = to_jsonb(o::int - 1)) order by o)
                  from generate_series(1, jsonb_array_length(x -> 'options')) o)
      ) order by i)
      from jsonb_array_elements(q.questions) with ordinality t(x, i)
    ),
    'attempts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', private.student_name(a.user_id), 'email', u.email, 'score', a.score, 'seconds', a.seconds,
        'started_at', a.started_at, 'finished_at', a.finished_at, 'answers', a.answers
      ) order by a.finished_at is null, a.score desc nulls last, a.seconds asc nulls last)
      from public.quiz_attempts a join auth.users u on u.id = a.user_id
      where a.quiz_id = q.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_quizzes() from public, anon;
revoke all on function public.admin_quiz_detail(uuid) from public, anon;
grant execute on function public.admin_quizzes() to authenticated;
grant execute on function public.admin_quiz_detail(uuid) to authenticated;

-- When a student hands in a quiz, ask the reminders function to tell the admins on their phones.
create or replace function private.quiz_played()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.finished_at is null and new.finished_at is not null then
    begin
      perform net.http_post(
        url := 'https://rylqekyltalygkifvzkw.supabase.co/functions/v1/send-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (select value from private.app_secrets where key = 'cron_secret')
        ),
        body := jsonb_build_object('action', 'quiz-played', 'quiz_id', new.quiz_id, 'user_id', new.user_id),
        timeout_milliseconds := 10000
      );
    exception when others then
      null; -- an alert is a nice-to-have: never block handing in
    end;
  end if;
  return null;
end;
$$;
revoke all on function private.quiz_played() from public, anon, authenticated;

drop trigger if exists quiz_played on public.quiz_attempts;
create trigger quiz_played after update of finished_at on public.quiz_attempts
  for each row execute function private.quiz_played();
