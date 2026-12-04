-- JobSeeky database schema
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Every table has Row Level Security, so each signed-in user only sees their own rows.

-- ---------------------------------------------------------------
-- Applications: one row per job you applied for (or are interested in)
-- ---------------------------------------------------------------
create table if not exists public.applications (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,

  -- Basics
  applied_date        date,
  applied_time        time,
  company             text not null,
  position            text not null,
  job_type            text,
  job_link            text,
  source              text,
  status              text not null default 'Applied',

  -- Where & how
  location            text,
  work_mode           text,            -- Onsite / Remote / Hybrid

  -- Job details
  experience_required text,
  key_skills          text,
  industry            text,
  company_size        text,
  jd_notes            text,

  -- Contact / recruiter
  contact_name        text,
  contact_email       text,
  contact_phone       text,
  applied_email       text,            -- which of your email addresses you used

  -- CV, salary & priority
  cv_version          text,
  cover_letter        boolean not null default false,
  salary              text,            -- salary as advertised (free text, e.g. "150k-200k LKR")
  expected_salary     numeric,
  offered_salary      numeric,
  priority            smallint check (priority between 1 and 5),

  -- Dates to watch
  closing_date        date,
  follow_up_date      date,

  remarks             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists applications_user_date_idx on public.applications (user_id, applied_date desc);

-- ---------------------------------------------------------------
-- Interviews: one row per interview round
-- ---------------------------------------------------------------
create table if not exists public.interviews (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  application_id  uuid references public.applications (id) on delete set null,
  interview_date  date,
  interview_time  time,
  company         text not null,
  position        text,
  round           text,                -- HR Screening, Technical Interview, ...
  mode            text,                -- Online / Onsite / Phone
  interviewer     text,
  result          text not null default 'Pending',
  notes           text,                -- questions asked, what to improve
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists interviews_user_date_idx on public.interviews (user_id, interview_date desc);

-- ---------------------------------------------------------------
-- Daily log: follow-ups done and notes for each day
-- (applications per day are counted from the applications table)
-- ---------------------------------------------------------------
create table if not exists public.daily_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date        date not null,
  follow_ups_done integer not null default 0,
  notes           text,
  updated_at      timestamptz not null default now(),
  unique (user_id, log_date)
);

-- ---------------------------------------------------------------
-- Settings: one row per user
-- ---------------------------------------------------------------
create table if not exists public.settings (
  user_id         uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  daily_target    integer not null default 10,
  stale_days      integer not null default 14,   -- after this many days with no reply, suggest "No Response"
  portfolio_url   text,                          -- your links, to copy into job forms (portfolio = primary)
  linkedin_url    text,
  github_url      text,
  updated_at      timestamptz not null default now()
);

-- For databases created before the links were added:
alter table public.settings add column if not exists portfolio_url text;
alter table public.settings add column if not exists linkedin_url  text;
alter table public.settings add column if not exists github_url    text;

-- ---------------------------------------------------------------
-- Keep updated_at fresh
-- ---------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists applications_touch on public.applications;
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

drop trigger if exists interviews_touch on public.interviews;
create trigger interviews_touch before update on public.interviews
  for each row execute function public.touch_updated_at();

drop trigger if exists daily_logs_touch on public.daily_logs;
create trigger daily_logs_touch before update on public.daily_logs
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------
-- Row Level Security: you can only read and change your own rows
-- ---------------------------------------------------------------
alter table public.applications enable row level security;
alter table public.interviews   enable row level security;
alter table public.daily_logs   enable row level security;
alter table public.settings     enable row level security;

drop policy if exists "own applications" on public.applications;
create policy "own applications" on public.applications
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own interviews" on public.interviews;
create policy "own interviews" on public.interviews
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own daily logs" on public.daily_logs;
create policy "own daily logs" on public.daily_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------
-- Table permissions for signed-in users (newer Supabase projects
-- do not grant these automatically). Visitors who are not signed in get nothing.
-- ---------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.applications, public.interviews, public.daily_logs, public.settings
  to authenticated;

-- ---------------------------------------------------------------
-- Push notifications (same as supabase/updates/02-notifications.sql)
-- ---------------------------------------------------------------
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

alter table public.settings add column if not exists timezone          text    not null default 'Asia/Colombo';
alter table public.settings add column if not exists notify_daily      boolean not null default true;
alter table public.settings add column if not exists notify_interviews boolean not null default true;
alter table public.settings add column if not exists last_digest_date  date;
alter table public.interviews add column if not exists reminder_sent_at timestamptz;
