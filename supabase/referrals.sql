-- Invite links: each student's link carries a code (the first 8 characters of their account id).
-- A new account that arrived through it is credited to them, once. Students only reach this table
-- through the functions below. Safe to run again.
create table if not exists public.referrals (
  referred_id uuid primary key references auth.users (id) on delete cascade,
  referrer_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.referrals enable row level security;
create index if not exists referrals_referrer_idx on public.referrals (referrer_id);

/** Credit the signed-in (new) student to whoever's link they came from. Quietly does nothing otherwise. */
create or replace function public.claim_referral(p_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  who uuid;
  matches int;
begin
  if me is null or p_code is null or p_code !~ '^[0-9a-f]{8}$' then return false; end if;
  -- only accounts made in the last 3 days: existing students can't credit someone later
  if (select created_at from auth.users where id = me) < now() - interval '3 days' then return false; end if;
  select count(*), min(id::text)::uuid into matches, who from auth.users where id::text like p_code || '%';
  if matches <> 1 or who = me then return false; end if;
  insert into public.referrals (referred_id, referrer_id) values (me, who) on conflict do nothing;
  return found;
end;
$$;

/** How many classmates joined through the signed-in student's link, and their first names. */
create or replace function public.my_referrals()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'count', count(*),
    'names', coalesce(jsonb_agg(split_part(private.student_name(r.referred_id), ' ', 1) order by r.created_at desc), '[]'::jsonb)
  )
  from public.referrals r
  where r.referrer_id = (select auth.uid())
$$;

revoke all on function public.claim_referral(text) from public, anon;
revoke all on function public.my_referrals() from public, anon;
grant execute on function public.claim_referral(text) to authenticated;
grant execute on function public.my_referrals() to authenticated;
