-- MVP hardening: human-readable membership ID, payment method, owner-only membership changes, realtime.
alter table gyms add column member_counter int not null default 0;
alter table members add column member_code text unique;
alter table payments add column method text not null default 'razorpay' check (method in ('razorpay','offline','demo_seed'));

create or replace function public.assign_member_code() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; pre text;
begin
  update gyms set member_counter = member_counter + 1 where id = new.gym_id
  returning member_counter, upper(left(regexp_replace(slug, '[^a-z0-9]', '', 'g'), 3)) into n, pre;
  new.member_code := pre || '-' || lpad(n::text, 5, '0');
  return new;
end $$;
create trigger trg_member_code before insert on members for each row when (new.member_code is null) execute function assign_member_code();

-- Staff may READ memberships; changes go through the audited backend (extend / record offline payment).
drop policy staff_all on memberships;
create policy staff_read on memberships for select using (is_staff(gym_id));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table members, memberships;
  end if; end $$;
