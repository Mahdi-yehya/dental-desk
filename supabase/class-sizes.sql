-- Class sizes: how many students have each course in their plan (any semester).
-- Students only see a course's number once it reaches 5, so small classes never look empty
-- and nobody can work out who the 1 or 2 people in a course are. The admin sees every number.
-- Only counts leave the database, never who. Run after admin.sql. Safe to run again.

create or replace function public.course_class_sizes()
returns table (course_code text, students int)
language sql
stable
security definer
set search_path = ''
as $$
  with codes as (
    select distinct d.user_id, upper(regexp_replace(c ->> 'code', '\s', '', 'g')) as code
    from public.user_data d
    cross join lateral jsonb_array_elements(case when jsonb_typeof(d.value) = 'array' then d.value else '[]'::jsonb end) s
    cross join lateral jsonb_array_elements(case when jsonb_typeof(s -> 'courses') = 'array' then s -> 'courses' else '[]'::jsonb end) c
    where d.key = 'semesters'
      and jsonb_typeof(c) = 'object'
      and coalesce(c ->> 'code', '') <> ''
  )
  select code, count(*)::int
  from codes
  where code ~ '^[A-Z]{2,5}[0-9]{3}$'
  group by code
  having count(*) >= 5 or public.is_admin()
  order by count(*) desc, code;
$$;
revoke all on function public.course_class_sizes() from public, anon;
grant execute on function public.course_class_sizes() to authenticated;
