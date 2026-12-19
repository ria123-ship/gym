-- Dashboard metrics. SECURITY INVOKER: RLS applies, so a staff user only ever sees their own gym.
create or replace function public.gym_overview(g uuid) returns json
language sql stable security invoker as $$
with d as (select (now() at time zone 'Asia/Kolkata')::date as today)
select json_build_object(
 'total_members',     (select count(*) from members where gym_id=g and deleted_at is null),
 'active_memberships',(select count(*) from memberships,d where gym_id=g and status='active' and expires_on>=d.today),
 'expired_memberships',(select count(*) from memberships,d where gym_id=g and (status='expired' or (status='active' and expires_on<d.today))),
 'upcoming_renewals', (select count(*) from memberships,d where gym_id=g and status='active' and expires_on between d.today and d.today+7),
 'new_enquiries_30d', (select count(*) from enquiries where gym_id=g and created_at>now()-interval '30 days'),
 'trial_bookings_30d',(select count(*) from trial_bookings where gym_id=g and status='confirmed' and created_at>now()-interval '30 days'),
 'revenue_this_month_inr',(select coalesce(sum(amount_paise),0)/100.0 from payments
     where gym_id=g and status='paid' and date_trunc('month',verified_at at time zone 'Asia/Kolkata')=date_trunc('month',now() at time zone 'Asia/Kolkata')),
 'pending_payments_count',(select count(*) from payments where gym_id=g and status='pending'),
 'pending_payments_inr',(select coalesce(sum(amount_paise),0)/100.0 from payments where gym_id=g and status='pending'),
 -- conversion = converted leads / all leads (all time); null if no leads
 'conversion_rate_pct',(select round(100.0*count(*) filter (where status='converted')/nullif(count(*),0),1) from leads where gym_id=g)
) $$;
