-- Fatima's Desk: one table that holds everything she saves.
-- Each row is one piece of the app (grades, decks, exams…) for one signed-in person.
-- Row Level Security makes sure each person can only ever see and change their own rows.

create table if not exists public.user_data (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

create policy "Read own data" on public.user_data
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Add own data" on public.user_data
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Change own data" on public.user_data
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Delete own data" on public.user_data
  for delete to authenticated using ((select auth.uid()) = user_id);

-- live updates between her devices
alter publication supabase_realtime add table public.user_data;

-- "Delete my account": a signed-in student deletes only their own account (auth.uid()).
-- Their user_data rows go with it (on delete cascade). The linter flags any SECURITY DEFINER
-- function signed-in users can call; that's intended here, and it can't touch anyone else.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Course files: a private bucket. Each student's files live under "<their user id>/<course id>/",
-- and the policies only let a signed-in student reach their own folder.
-- (Deleting an account removes the files from the app first: storage can't be emptied from SQL.)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-files', 'course-files', false, 15728640,
  array[
    'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Course files: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Course files: add own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Course files: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'course-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
