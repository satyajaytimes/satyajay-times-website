create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  content text,
  caption text,
  image_url text,
  video_url text,
  is_breaking boolean default false,
  is_featured boolean default false,
  is_published boolean default true,
  author text,
  tags text,
  created_at timestamptz default now()
);

create table if not exists ticker (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  is_active boolean default true,
  display_order integer default 0,
  created_at timestamptz default now()
);

create table if not exists epapers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issue_date date not null,
  image_url text,
  pdf_url text,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Storage buckets. Run in Supabase SQL editor if buckets do not already exist.
insert into storage.buckets (id, name, public) values
  ('article-images', 'article-images', true),
  ('epaper-images', 'epaper-images', true),
  ('epaper-pdfs', 'epaper-pdfs', true)
on conflict (id) do nothing;

-- Admin list. Only users listed here can change content; being logged in is not enough.
-- Add an admin (Supabase SQL editor): insert into public.admins (user_id) select id from auth.users where email = 'editor@example.com';
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz default now()
);

alter table public.admins enable row level security;
-- Users may check whether they themselves are an admin. Nobody can add admins from the website.
create policy "Users read own admin row" on public.admins for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- App install count: one row per phone the first time it opens the installed app. Only the time is stored.
create table if not exists public.app_installs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now()
);
alter table public.app_installs enable row level security;
create policy "Anyone records an app install" on public.app_installs for insert to anon, authenticated
  with check (created_at between now() - interval '1 minute' and now() + interval '1 minute');
create policy "Admins read app installs" on public.app_installs for select to authenticated using (public.is_admin());

-- RLS: public can read published/active content; only admins manage content.
alter table articles enable row level security;
alter table ticker enable row level security;
alter table epapers enable row level security;

create policy "Public read published articles" on articles for select using (is_published = true);
create policy "Admins manage articles" on articles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public read active ticker" on ticker for select using (is_active = true);
create policy "Admins manage ticker" on ticker for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Public read active epapers" on epapers for select using (is_active = true);
create policy "Admins manage epapers" on epapers for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Public read article images" on storage.objects for select using (bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));
create policy "Admins upload files" on storage.objects for insert to authenticated with check (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));
create policy "Admins update files" on storage.objects for update to authenticated using (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs')) with check (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));
create policy "Admins delete files" on storage.objects for delete to authenticated using (public.is_admin() and bucket_id in ('article-images', 'epaper-images', 'epaper-pdfs'));
