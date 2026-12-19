-- Analytics. SECURITY INVOKER: RLS limits results to the caller's own gym. All figures come from table rows.
-- renewal_rate_pct = of memberships (active/expired) whose expiry date has passed, % whose member later started another membership.
create or replace function public.gym_analytics(g uuid) returns json
language sql stable security invoker as $$
with months as (
  select (date_trunc('month', now() at time zone 'Asia/Kolkata') - make_interval(months => i))::date as m from generate_series(5,0,-1) i),
today as (select (now() at time zone 'Asia/Kolkata')::date d)
select json_build_object(
 'monthly', (select json_agg(json_build_object('month', to_char(months.m,'Mon YY'),
     'revenue_inr', coalesce((select sum(amount_paise) from payments where gym_id=g and status='paid'
         and date_trunc('month', verified_at at time zone 'Asia/Kolkata')::date = months.m),0)/100.0,
     'new_memberships', (select count(*) from memberships where gym_id=g and status in ('active','expired')
         and date_trunc('month', starts_on)::date = months.m)) order by months.m) from months),
 'plans', (select coalesce(json_agg(json_build_object('plan', p.name, 'count', p.c)), '[]'::json) from
     (select pl.name, count(*) c from memberships ms join membership_plans pl on pl.id=ms.plan_id
      where ms.gym_id=g and ms.status in ('active','expired') group by pl.name order by c desc) p),
 'leads', (select coalesce(json_agg(json_build_object('status', s.status, 'count', s.c)), '[]'::json) from
     (select status, count(*) c from leads where gym_id=g group by status) s),
 'active_count',  (select count(*) from memberships, today where gym_id=g and status='active' and expires_on>=today.d),
 'expired_count', (select count(*) from memberships, today where gym_id=g and (status='expired' or (status='active' and expires_on<today.d))),
 'renewal_rate_pct', (select round(100.0*count(*) filter (where exists (select 1 from memberships m2 where m2.member_id=m.member_id
        and m2.status in ('active','expired') and m2.starts_on > m.starts_on))/nullif(count(*),0),1)
     from memberships m, today where m.gym_id=g and m.status in ('active','expired') and m.expires_on < today.d)
) $$;
