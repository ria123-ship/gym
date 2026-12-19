-- GymFlow AI core schema. Every tenant table carries gym_id.
create extension if not exists pgcrypto;
create extension if not exists citext;

create table gyms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  is_demo boolean not null default false,
  logo_url text, contact_email citext, contact_phone text,
  address text, timings jsonb not null default '{}',
  facilities jsonb not null default '[]', policies jsonb not null default '{}',
  timezone text not null default 'Asia/Kolkata',
  currency char(3) not null default 'INR',
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table gym_staff (
  gym_id uuid not null references gyms(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('owner','admin','staff')),
  created_at timestamptz not null default now(),
  primary key (gym_id, user_id)
);
create index on gym_staff(user_id);

create table membership_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  name text not null,
  period text not null check (period in ('monthly','quarterly','half_yearly','annual')),
  duration_days int not null check (duration_days > 0),
  price_paise int not null check (price_paise >= 0),
  discount_paise int not null default 0 check (discount_paise >= 0 and discount_paise <= price_paise),
  terms text, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on membership_plans(gym_id, is_active);

create table members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  full_name text not null, email citext not null, phone text,
  consent_email boolean not null default false, consent_whatsapp boolean not null default false,
  terms_accepted_at timestamptz, deleted_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (gym_id, email)
);
create index on members(gym_id); create index on members(user_id);

create table memberships (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  plan_id uuid not null references membership_plans(id),
  status text not null default 'pending' check (status in ('pending','active','expired','cancelled')),
  starts_on date, expires_on date,
  card_code text unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (expires_on is null or starts_on is null or expires_on >= starts_on)
);
create index on memberships(gym_id, status, expires_on);

create table payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  membership_id uuid not null references memberships(id) on delete cascade,
  amount_paise int not null check (amount_paise >= 0),
  currency char(3) not null default 'INR',
  status text not null default 'pending' check (status in ('pending','paid','failed','refunded')),
  gateway_order_id text unique, gateway_payment_id text unique,
  verified_at timestamptz, receipt_no text unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on payments(gym_id, status);

-- Idempotency: one row per gateway event id; insert conflict = already processed.
create table webhook_events (
  event_id text primary key, gym_id uuid references gyms(id) on delete cascade,
  provider text not null, payload jsonb not null,
  processed_at timestamptz, created_at timestamptz not null default now()
);

create table enquiries (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  name text not null, contact text not null, message text,
  source text not null default 'website', consent boolean not null default false,
  created_at timestamptz not null default now()
);
create table leads (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  enquiry_id uuid references enquiries(id) on delete set null,
  status text not null default 'new' check (status in ('new','contacted','interested','converted','closed')),
  source text, follow_up_on date, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on leads(gym_id, status);

create table trainers (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  name text not null, bio text, photo_url text, is_active boolean not null default true
);
create table classes (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  trainer_id uuid references trainers(id) on delete set null,
  title text not null, starts_at timestamptz not null, ends_at timestamptz not null,
  capacity int not null check (capacity > 0), is_trial_slot boolean not null default false,
  check (ends_at > starts_at)
);
create index on classes(gym_id, starts_at);

create table trial_bookings (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  name text not null, contact text not null,
  status text not null default 'confirmed' check (status in ('confirmed','cancelled','attended','no_show')),
  created_at timestamptz not null default now()
);
-- Prevent duplicate booking of same slot by same contact
create unique index trial_no_dupes on trial_bookings(class_id, contact) where status = 'confirmed';

create table attendance (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  checked_in_at timestamptz not null default now()
);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  member_id uuid references members(id) on delete set null,
  channel text not null check (channel in ('email','whatsapp','owner')),
  template text not null, status text not null default 'queued' check (status in ('queued','sent','failed')),
  dedupe_key text not null, error text, sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (gym_id, dedupe_key)   -- e.g. renewal:<membership_id>:7d
);
create table automation_workflows (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  code char(1) not null check (code between 'A' and 'I'),
  name text not null, is_enabled boolean not null default true,
  schedule_cron text, config jsonb not null default '{}',
  unique (gym_id, code)
);
create table automation_runs (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  workflow_id uuid not null references automation_workflows(id) on delete cascade,
  status text not null check (status in ('running','succeeded','partial','failed')),
  actions jsonb not null default '[]',  -- each action records its own real outcome
  error text, retry_count int not null default 0,
  started_at timestamptz not null default now(), finished_at timestamptz
);
create index on automation_runs(gym_id, started_at desc);

create table knowledge_base (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  topic text not null, content text not null, is_published boolean not null default true,
  updated_at timestamptz not null default now()
);
create table support_requests (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  subject text not null, body text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);
create table audit_logs (
  id bigint generated always as identity primary key,
  gym_id uuid references gyms(id) on delete cascade,
  actor_id uuid, action text not null, entity text, entity_id text, meta jsonb,
  created_at timestamptz not null default now()
);
