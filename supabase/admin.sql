-- The admin: who can remove anything in Chat, see reports, and see who wrote an anonymous post.
-- Run after schema.sql, before chat.sql. Safe to run again.

-- Nobody can read or change this table from the app.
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
