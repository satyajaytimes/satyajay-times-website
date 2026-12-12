-- Restrict content changes to listed admins. Before this, any logged-in user could
-- create, edit or delete articles, ticker items, e-papers and uploaded files.
-- Run once in the Supabase SQL editor. Safe to run again.
begin;

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.admins enable row level security;
drop policy if exists "Users read own admin row" on public.admins;
create policy "Users read own admin row" on public.admins for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- Keep everyone who can log in today as an admin, so nobody is locked out.
-- Afterwards, delete rows for accounts that should not edit the site.
insert into public.admins (user_id) select id from auth.users on conflict do nothing;

drop policy if exists "Admins manage articles" on articles;
create policy "Admins manage articles" on articles for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage ticker" on ticker;
create policy "Admins manage ticker" on ticker for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins manage epapers" on epapers;
create policy "Admins manage epapers" on epapers for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated upload files" on storage.objects;
drop policy if exists "Authenticated update files" on storage.objects;
drop policy if exists "Authenticated delete files" on storage.objects;
drop policy if exists "Admins upload files" on storage.objects;
drop policy if exists "Admins update files" on storage.objects;
drop policy if exists "Admins delete files" on storage.objects;
create policy "Admins upload files" on storage.objects for insert to authenticated with check (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));
create policy "Admins update files" on storage.objects for update to authenticated using (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs')) with check (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));
create policy "Admins delete files" on storage.objects for delete to authenticated using (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));

commit;

-- Check who is an admin:
--   select u.email from public.admins a join auth.users u on u.id = a.user_id;
-- Remove one:
--   delete from public.admins where user_id = (select id from auth.users where email = 'someone@example.com');
