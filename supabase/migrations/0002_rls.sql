-- Tenant isolation. Writes to payments/memberships activation happen ONLY via backend (service role).
create or replace function public.staff_role(g uuid) returns text
language sql stable security definer set search_path = public as $$
  select role from gym_staff where gym_id = g and user_id = auth.uid() $$;
create or replace function public.is_staff(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from gym_staff where gym_id = g and user_id = auth.uid()) $$;
create or replace function public.my_member_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from members where user_id = auth.uid() and deleted_at is null $$;

do $$ declare t text; begin
  foreach t in array array['gyms','profiles','gym_staff','membership_plans','members','memberships','payments',
    'webhook_events','enquiries','leads','trainers','classes','trial_bookings','attendance','notifications',
    'automation_workflows','automation_runs','knowledge_base','support_requests','audit_logs']
  loop execute format('alter table %I enable row level security', t); end loop; end $$;

-- Staff: full read/write inside their own gym only
do $$ declare t text; begin
  foreach t in array array['membership_plans','members','memberships','leads','trainers','classes','trial_bookings',
    'attendance','knowledge_base','support_requests','automation_workflows'] loop
    execute format('create policy staff_all on %I for all using (is_staff(gym_id)) with check (is_staff(gym_id))', t);
  end loop;
  -- Staff read-only (backend writes these)
  foreach t in array array['payments','enquiries','notifications','automation_runs','audit_logs'] loop
    execute format('create policy staff_read on %I for select using (is_staff(gym_id))', t);
  end loop; end $$;

create policy gym_staff_read on gyms for select using (is_staff(id));
create policy gym_owner_update on gyms for update using (staff_role(id) in ('owner','admin'));
create policy self_profile on profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy staff_list on gym_staff for select using (is_staff(gym_id));

-- Public (anon) read of published storefront data only
create policy public_gym on gyms for select using (status = 'active');
create policy public_plans on membership_plans for select using (is_active);
create policy public_trainers on trainers for select using (is_active);
create policy public_classes on classes for select using (true);
create policy public_kb on knowledge_base for select using (is_published);

-- Customers: own rows only
create policy own_member on members for select using (id in (select my_member_ids()));
create policy own_memberships on memberships for select using (member_id in (select my_member_ids()));
create policy own_payments on payments for select using (
  membership_id in (select id from memberships where member_id in (select my_member_ids())));
create policy own_support on support_requests for all
  using (member_id in (select my_member_ids())) with check (member_id in (select my_member_ids()));
-- webhook_events: no policies = no client access (service role only)
