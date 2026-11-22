-- Run this once in your Supabase project: Dashboard → SQL Editor → New query → paste → Run.
-- It creates the tables for bookings and money, a private folder for bill photos,
-- and rules so every login can only ever see its own data.

create table if not exists public.bookings (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.transactions (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.settings (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.bookings     enable row level security;
alter table public.transactions enable row level security;
alter table public.settings     enable row level security;

drop policy if exists "own bookings" on public.bookings;
create policy "own bookings" on public.bookings
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own transactions" on public.transactions;
create policy "own transactions" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Bill photos: private bucket, each login has its own folder named after its user id.
insert into storage.buckets (id, name, public)
values ('bills', 'bills', false)
on conflict (id) do nothing;

drop policy if exists "own bill photos read" on storage.objects;
create policy "own bill photos read" on storage.objects
  for select to authenticated
  using (bucket_id = 'bills' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own bill photos add" on storage.objects;
create policy "own bill photos add" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'bills' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own bill photos change" on storage.objects;
create policy "own bill photos change" on storage.objects
  for update to authenticated
  using (bucket_id = 'bills' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own bill photos delete" on storage.objects;
create policy "own bill photos delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'bills' and (storage.foldername(name))[1] = (select auth.uid())::text);
