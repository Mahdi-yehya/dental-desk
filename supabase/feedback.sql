-- Feedback: students suggest updates or report problems; the admin reads them in the admin page.
-- Feedback is linked to the account (so the admin can follow up). Students see their own and its status.
-- Run after admin.sql. Safe to run again.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('idea', 'bug', 'other')),
  body text not null check (char_length(body) between 1 and 2000),
  -- "iPhone", "Android", "Computer": helps with bugs
  device text check (char_length(device) <= 40),
  status text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_recent on public.feedback (created_at desc);
create index if not exists feedback_user on public.feedback (user_id);
alter table public.feedback enable row level security;

-- New feedback is always "new" and from the sender; at most 10 a day, to stop floods.
create or replace function public.guard_feedback()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.feedback f where f.user_id = auth.uid() and f.created_at > now() - interval '1 day') >= 10 then
      raise exception 'Too much feedback today';
    end if;
    new.user_id := auth.uid();
    new.status := 'new';
    new.created_at := now();
    return new;
  end if;
  -- only the admin changes feedback, and only its status
  new.id := old.id;
  new.user_id := old.user_id;
  new.kind := old.kind;
  new.body := old.body;
  new.device := old.device;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists guard_feedback on public.feedback;
create trigger guard_feedback before insert or update on public.feedback
  for each row execute function public.guard_feedback();

drop policy if exists "Feedback: see own or admin" on public.feedback;
create policy "Feedback: see own or admin" on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Feedback: send own" on public.feedback;
create policy "Feedback: send own" on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "Feedback: admin marks" on public.feedback;
create policy "Feedback: admin marks" on public.feedback for update to authenticated
  using ((select public.is_admin()));
drop policy if exists "Feedback: admin deletes" on public.feedback;
create policy "Feedback: admin deletes" on public.feedback for delete to authenticated
  using ((select public.is_admin()));

-- Admin: feedback with who sent it.
create or replace function public.admin_feedback(p_status text default null)
returns table (id uuid, kind text, body text, device text, status text, created_at timestamptz, name text, email text)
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
  select f.id, f.kind, f.body, f.device, f.status, f.created_at,
    nullif(trim(pr.value ->> 'name'), ''), u.email::text
  from public.feedback f
  join auth.users u on u.id = f.user_id
  left join public.user_data pr on pr.user_id = f.user_id and pr.key = 'profile'
  where p_status is null or f.status = p_status
  order by f.created_at desc
  limit 300;
end;
$$;
revoke all on function public.admin_feedback(text) from public, anon;
grant execute on function public.admin_feedback(text) to authenticated;
