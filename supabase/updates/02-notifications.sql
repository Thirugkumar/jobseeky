-- JobSeeky update: push notifications
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- Each device (phone, laptop) that turned on notifications
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  device      text,
  created_at  timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "own push subscriptions" on public.push_subscriptions;
create policy "own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Notification settings
alter table public.settings add column if not exists timezone            text    not null default 'Asia/Colombo';
alter table public.settings add column if not exists notify_daily        boolean not null default true;
alter table public.settings add column if not exists notify_interviews   boolean not null default true;
alter table public.settings add column if not exists last_digest_date    date;

-- Remember which interviews already got their "starts soon" reminder
alter table public.interviews add column if not exists reminder_sent_at timestamptz;

-- My links (in case the earlier update was not run yet)
alter table public.settings add column if not exists portfolio_url text;
alter table public.settings add column if not exists linkedin_url  text;
alter table public.settings add column if not exists github_url    text;
