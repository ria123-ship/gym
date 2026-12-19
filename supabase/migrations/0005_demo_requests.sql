-- Datavero sales leads (not tenant data). RLS on, no policies: only the backend (service role) can write/read.
create table demo_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null, business text, contact text not null, message text,
  consent boolean not null check (consent), created_at timestamptz not null default now());
alter table demo_requests enable row level security;
