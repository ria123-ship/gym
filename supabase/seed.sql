-- DEMONSTRATION DATA ONLY: fictional gym. Do not load into production.
insert into gyms (id, slug, name, is_demo, contact_email, timings, facilities)
values ('00000000-0000-0000-0000-00000000d001','demo-fitness-studio','Demo Fitness Studio (DEMO)',true,'demo@example.com',
 '{"Mon-Sat":"6:00 AM - 10:00 PM","Sun":"7:00 AM - 12:00 PM"}','["Cardio zone","Free weights","Locker rooms"]');
insert into membership_plans (gym_id,name,period,duration_days,price_paise,discount_paise,terms) values
('00000000-0000-0000-0000-00000000d001','Monthly','monthly',30,150000,0,'Demo terms: non-transferable.'),
('00000000-0000-0000-0000-00000000d001','Quarterly','quarterly',90,400000,50000,'Demo terms: non-transferable.'),
('00000000-0000-0000-0000-00000000d001','Annual','annual',365,1400000,200000,'Demo terms: non-transferable.');
insert into trainers (gym_id,name,bio) values
('00000000-0000-0000-0000-00000000d001','Sample Trainer A','Demo profile. Replace with real trainer details.');
insert into knowledge_base (gym_id,topic,content) values
('00000000-0000-0000-0000-00000000d001','Opening hours','Mon-Sat 6 AM to 10 PM, Sunday 7 AM to 12 PM (demo).'),
('00000000-0000-0000-0000-00000000d001','Payment methods','UPI, cards and netbanking via Razorpay test mode (demo).');

-- DEMO customers (fictional, .invalid addresses can never receive email). Payments are tagged method='demo_seed'.
do $$
declare g uuid := '00000000-0000-0000-0000-00000000d001'; pm uuid; pq uuid; pa uuid; m uuid; ms uuid; i int; e uuid;
begin
  select id into pm from membership_plans where gym_id=g and period='monthly' limit 1;
  select id into pq from membership_plans where gym_id=g and period='quarterly' limit 1;
  select id into pa from membership_plans where gym_id=g and period='annual' limit 1;
  insert into members(gym_id,full_name,email,phone,consent_email) values (g,'Demo Member 1 (fictional)','demo.member1@example.invalid','9000000001',true) returning id into m;
  insert into memberships(gym_id,member_id,plan_id,status,starts_on,expires_on,card_code) values (g,m,pm,'active',current_date-25,current_date+5,'demo-card-1') returning id into ms;
  insert into payments(gym_id,membership_id,amount_paise,status,method,verified_at,receipt_no) values (g,ms,150000,'paid','demo_seed',now()-interval '25 days','DEMO-RCPT-1');
  insert into members(gym_id,full_name,email,phone,consent_email) values (g,'Demo Member 2 (fictional)','demo.member2@example.invalid','9000000002',true) returning id into m;
  insert into memberships(gym_id,member_id,plan_id,status,starts_on,expires_on,card_code) values (g,m,pq,'active',current_date-30,current_date+60,'demo-card-2') returning id into ms;
  insert into payments(gym_id,membership_id,amount_paise,status,method,verified_at,receipt_no) values (g,ms,350000,'paid','demo_seed',now()-interval '30 days','DEMO-RCPT-2');
  insert into members(gym_id,full_name,email,phone,consent_email) values (g,'Demo Member 3 (fictional)','demo.member3@example.invalid','9000000003',false) returning id into m;
  insert into memberships(gym_id,member_id,plan_id,status,starts_on,expires_on,card_code) values (g,m,pm,'expired',current_date-60,current_date-30,'demo-card-3') returning id into ms;
  insert into payments(gym_id,membership_id,amount_paise,status,method,verified_at,receipt_no) values (g,ms,150000,'paid','demo_seed',now()-interval '60 days','DEMO-RCPT-3');
  insert into members(gym_id,full_name,email,phone,consent_email) values (g,'Demo Member 4 (fictional)','demo.member4@example.invalid','9000000004',false) returning id into m;
  insert into memberships(gym_id,member_id,plan_id,status) values (g,m,pa,'pending') returning id into ms;
  insert into payments(gym_id,membership_id,amount_paise,status,method) values (g,ms,1200000,'pending','offline');
  for i in 1..3 loop
    insert into enquiries(gym_id,name,contact,message,consent) values (g,'Demo Enquirer '||i,'demo'||i||'@example.invalid','Demo enquiry '||i,true) returning id into e;
    insert into leads(gym_id,enquiry_id,status,source) values (g,e,(array['new','contacted','converted'])[i],'website');
  end loop;
end $$;
