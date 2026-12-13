-- Count of app installs, shown in the admin panel. Each row is one phone opening the
-- installed app for the first time; only the time is stored, no personal details.
-- Run once in the Supabase SQL editor. Safe to run again.
begin;

create table if not exists public.app_installs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);
alter table public.app_installs enable row level security;

-- Anyone can add a row, but only with the current time (no back-dated or future rows).
drop policy if exists "Anyone records an app install" on public.app_installs;
create policy "Anyone records an app install" on public.app_installs for insert to anon, authenticated
  with check (created_at between now() - interval '1 minute' and now() + interval '1 minute');

-- Only admins can read the count.
drop policy if exists "Admins read app installs" on public.app_installs;
create policy "Admins read app installs" on public.app_installs for select to authenticated using (public.is_admin());

commit;
