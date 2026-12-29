-- Run by tests/schema.sh on its throwaway database, with the owner signed in.
-- Every way the panel has to read, write or delete a record, tried by a staff
-- login holding each permission in turn. A login must be able to do what its
-- one permission is for and nothing else. After that, the logins themselves.
begin;
set local role authenticated;
do $test$
declare yesterday timestamptz:=((now() at time zone 'Asia/Kolkata')::date-1+time '14:00') at time zone 'Asia/Kolkata';
begin
  assert public.active_owner();
  perform public.save_panel_visit(gen_random_uuid(),null,'Unpaid visit','9000000051','2099-04-12 14:00+05:30',
    'potli-massage',60,1699,null,null,null,169900,'14:45','01',null);
  perform public.save_panel_visit(gen_random_uuid(),null,'Extra visit','9000000052','2099-04-12 15:00+05:30',
    'potli-massage',60,1699,null,null,null,169900,'15:45','02',null);
  insert into public.extra_charges(appointment_id,cash_paise)
    select id,50000 from public.appointments where guest_name='Extra visit';
  perform public.save_customer_visit(gen_random_uuid(),'Paid visit','9000000053',yesterday,
    'potli-massage',60,1699,null,null,'cash',169900,'14:45','03');
  insert into public.services(slug,title,description,category,minutes,price)
    values('spare-service','Spare service','Nobody booked it','Body massage',60,999);
  insert into public.staff(name,phone,job_title) values('Spare staff','9000000056','Therapist');
  insert into public.expense_groups(name) values('Spare group'),('Used group');
  insert into public.expense_names(name,group_id) select v.name,g.id
    from (values ('Spare name'),('Used name')) v(name), public.expense_groups g where g.name='Used group';
  insert into public.expenses(expense_name_id,amount_paise) select id,9500 from public.expense_names where name='Used name';
  update public.site_settings set announcement='Closed on Monday',enabled=true where id;
end $test$;
reset role;
insert into public.customers(name,phone) values('Spare customer','9000000057');
set local role anon;
select public.request_appointment('Web guest','9777777777','2099-02-01 14:15+05:30','potli-massage');
reset role;

insert into public.staff(id,name,phone,job_title) values
  ('00000000-0000-0000-0000-0000000000a2','Desk staff','9000000054','Receptionist');
-- The panel says who is signed in: nobody's name for an admin without one, the
-- admin's own once it is set, and the profile's for a staff login.
do $name$ begin
  assert public.panel_access()->'name'='null'::jsonb;
  update bls_private.owners set display_name='Owner name';
  assert public.panel_access()->>'name'='Owner name';
end $name$;
update bls_private.owners set staff_id='00000000-0000-0000-0000-0000000000a2';
do $name$ begin
  assert public.panel_access()->>'name'='Desk staff' and public.panel_access()->>'role'='staff';
end $name$;

-- What each attempt needs. Any one of them is enough.
create temp table attempts(name text, needs text[], call text) on commit drop;
grant select on attempts to authenticated;
do $fill$
declare
  a public.appointments%rowtype;
  web public.appointments%rowtype;
begin
  select * into strict a from public.appointments where guest_name='Unpaid visit';
  select * into strict web from public.appointments where guest_name='Web guest';
  insert into attempts values
  ('book, first version','{visits_add}',format('select public.panel_book(null,%L,%L,%L,%L,60,1699,null,null,null)',
    'New guest','9000000055','2099-05-02 14:00+05:30','potli-massage')),
  ('book, second version','{visits_add}',format('select public.save_panel_booking(gen_random_uuid(),null,%L,%L,%L,%L,60,1699,null,null,null)',
    'New guest','9000000055','2099-05-01 14:00+05:30','potli-massage')),
  ('book','{visits_add}',format('select public.save_panel_visit(gen_random_uuid(),null,%L,%L,%L,%L,60,1699,null,null,%L,169900,%L,null,null)',
    'New guest','9000000055','2099-05-03 14:00+05:30','potli-massage','cash','14:45')),
  ('book, cash and UPI','{visits_add}',format('select public.save_split_visit(gen_random_uuid(),null,%L,%L,%L,%L,60,1699,null,null,169900,%L,null,false,100000,69900)',
    'New guest','9000000055','2099-05-04 14:00+05:30','potli-massage','14:45')),
  ('confirm','{visits_edit}',format('select public.save_panel_visit(gen_random_uuid(),%L,null,null,%L,%L,60,1699,null,null,null,169900,%L,null,null)',
    web.id,web.starts_at,'potli-massage','15:00')),
  ('confirm, cash and UPI','{visits_edit}',format('select public.save_split_visit(gen_random_uuid(),%L,null,null,%L,%L,60,1699,null,null,169900,%L,null,false,100000,69900)',
    web.id,web.starts_at,'potli-massage','15:00')),
  ('completed visit','{customers_add}',format('select public.save_customer_visit(gen_random_uuid(),%L,%L,date_trunc(%L,now()),%L,60,1699,null,null,%L,169900,null,null)',
    'New guest','9000000055','minute','potli-massage','upi')),
  ('completed visit, cash and UPI','{customers_add}',format('select public.save_split_visit(gen_random_uuid(),null,%L,%L,date_trunc(%L,now()),%L,60,1699,null,null,169900,null,null,true,100000,69900)',
    'New guest','9000000055','minute','potli-massage')),
  ('move','{visits_edit}',format('select public.change_visit(%L,%L,%L,%L,null,null)',a.id,'move','booked','2099-04-13 14:00+05:30')),
  ('cancel','{visits_edit}',format('select public.change_visit(%L,%L,%L,null,null,null)',a.id,'cancelled','booked')),
  ('take payment','{visits_edit}',format('select public.collect_visit_payment(%L,%L,%L,169900)',a.id,'booked','upi')),
  ('take cash and UPI','{visits_edit}',format('select public.split_visit_payment(%L,%L,100000,69900,null)',a.id,'booked')),
  ('edit visit, first version','{visits_edit}',format('select public.edit_panel_visit(%L,%L,null,null,null,null,null,null,null)',a.id,a.revision)),
  ('edit visit','{visits_edit}',format('select public.edit_panel_visit_details(%L,%L,%L,%L,null,null,null,null,null,180000,%L,null,null,null)',
    a.id,a.revision,'Corrected name',a.guest_phone,'14:45')),
  ('edit customer','{customers_edit,visits_edit}',format('select public.edit_panel_customer(%L,%L,%L,%L,%L)',
    a.customer_id,a.guest_name,a.guest_phone,'Renamed',a.guest_phone)),
  ('add service','{services_add}',$$insert into public.services(slug,title,description,category,minutes,price)
    values('new-service','New service','Test','Body massage',60,999) returning slug$$),
  ('edit service','{services_edit}',$$update public.services set price=998 where slug='spare-service' returning slug$$),
  ('add staff','{staff_add}',$$insert into public.staff(name,phone,job_title) values('New staff','9000000058','Therapist') returning id$$),
  ('edit staff','{staff_edit}',$$update public.staff set salary_paise=100 where name='Spare staff' returning id$$),
  ('add expense group','{expenses_add}',$$insert into public.expense_groups(name) values('New group') returning id$$),
  ('edit expense group','{expenses_edit}',$$update public.expense_groups set name='Renamed group' where name='Spare group' returning id$$),
  ('add expense name','{expenses_add}',$$insert into public.expense_names(name,group_id) select 'New name',id from public.expense_groups where name='Used group' returning id$$),
  ('edit expense name','{expenses_edit}',$$update public.expense_names set name='Renamed name' where name='Spare name' returning id$$),
  ('add expense','{expenses_add}',$$insert into public.expenses(expense_name_id,amount_paise) select id,100 from public.expense_names where name='Used name' returning id$$),
  ('edit expense','{expenses_edit}',$$update public.expenses set amount_paise=9600,
    expense_name_id=(select id from public.expense_names where name='Spare name') where amount_paise=9500 returning id$$),
  ('add review','{website_add}',$$insert into public.guest_reviews(name,stars,text) values('Test',5,'Test') returning id$$),
  ('edit review','{website_edit}',$$update public.guest_reviews set published=false where name='Jay Sahu' returning id$$),
  ('edit website','{website_edit}',$$update public.site_settings set street='New street' where id returning id$$);
  insert into attempts
    select 'delete '||kind,needs,format('select public.delete_panel_record(%L,%L,%L)',kind,key,expected) from (
      select 'visit','{visits_delete}'::text[],a.id::text,a.revision::text
      union all select 'customer','{customers_delete}',id::text,name||'/'||phone from public.customers where name='Spare customer'
      union all select 'service','{services_delete}','spare-service','Spare service'
      union all select 'staff','{staff_delete}',id::text,name from public.staff where name='Spare staff'
      union all select 'group','{expenses_delete}',id::text,name from public.expense_groups where name='Spare group'
      union all select 'expense_name','{expenses_delete}',id::text,name from public.expense_names where name='Spare name'
      union all select 'expense','{expenses_delete}',id::text,label||'/'||amount_paise from public.expenses where amount_paise=9500
      union all select 'review','{website_delete}',id::text,text from public.guest_reviews where name='Jay Sahu'
      union all select 'announcement','{website_delete}','','Closed on Monday'
    ) v(kind,needs,key,expected);
  -- Payments once taken, and logins, are the admin's alone whatever a staff
  -- login holds. Extra charges have four permissions of their own.
  insert into attempts
    select 'delete payment','{}'::text[],format('select public.correct_panel_payment(%L,%L,%L,null)',id,appointment_id,method) from public.payments
    union all select 'payment method','{}',format('select public.correct_panel_payment(%L,%L,%L,%L)',id,appointment_id,method,'upi') from public.payments
    union all select 'read extra charge','{charges}','select id from public.extra_charges'
    union all select 'add extra charge','{charges_add}',format('insert into public.extra_charges(appointment_id,cash_paise) values(%L,100) returning id',a.id)
    union all select 'edit extra charge','{charges_edit}','update public.extra_charges set cash_paise=1 returning id'
    union all select 'delete extra charge','{charges_delete}','delete from public.extra_charges returning id'
    union all select 'extra charge summary','{charges}','select 1 where public.extra_charge_summary(null) is not null'
    union all select 'staff logins','{}','select id from public.permission_page(0)'
    union all select 'own access','{}',format('select public.set_staff_access(%L,%L,%L,true,null)',
      '00000000-0000-0000-0000-0000000000a2','owner@example.test','{dashboard}');
  -- Reading. Appointments and Customers show the same visits and guests.
  insert into attempts values
  ('read dashboard','{dashboard}','select 1 where public.today_summary() is not null'),
  ('read visits','{visits,customers}','select id from public.appointments'),
  ('read payments','{visits,customers}','select id from public.payments'),
  ('read customers','{visits,customers}','select id from public.panel_customers('''',null,null,false,8)'),
  ('read therapists','{visits,customers}','select id from public.staff_directory()'),
  ('read staff','{staff}','select id from public.staff'),
  ('read expense groups','{expenses}','select id from public.expense_groups'),
  ('read expense names','{expenses}','select id from public.expense_names'),
  ('read expenses','{expenses}','select id from public.expenses'),
  ('read hidden services','{services}','select slug from public.services where not published'),
  ('read reviews','{website}','select id from public.guest_reviews'),
  ('read website','{website}','select id from public.site_settings where not enabled');
end $fill$;
update public.services set published=false where slug='spare-service';
update public.site_settings set enabled=false where id;

-- Try all of them, undoing each. Anything but a refusal or an empty answer
-- counts as allowed, and any other error stops the test.
create function pg_temp.allowed_now() returns text[] language plpgsql as $$
declare
  attempt record;
  touched integer;
  done text[]:='{}';
begin
  for attempt in select * from attempts loop
    begin
      execute attempt.call;
      get diagnostics touched=row_count;
      raise exception using errcode='ZZ001';
    exception
      when insufficient_privilege then null;
      -- The charge's own trigger cannot find a visit this login cannot see.
      when foreign_key_violation then
        if attempt.name<>'add extra charge' then raise; end if;
      when sqlstate 'ZZ001' then if touched>0 then done:=done||attempt.name; end if;
    end;
  end loop;
  return (select coalesce(array_agg(n order by n),'{}') from unnest(done) n);
end $$;

do $test$
declare
  given text;
  held text[];
  expected text[];
  allowed text[];
begin
  foreach given in array array['dashboard','visits','visits_add','visits_edit','visits_delete','charges','charges_add','charges_edit','charges_delete',
    'customers','customers_add','customers_edit','customers_delete','services','services_add','services_edit','services_delete',
    'staff','staff_add','staff_edit','staff_delete','expenses','expenses_add','expenses_edit','expenses_delete',
    'website','website_add','website_edit','website_delete','nothing','everything'] loop
    held:=case given when 'nothing' then '{}'
      when 'everything' then (select array_agg(distinct n) from attempts, unnest(needs) n)
      else array(select distinct unnest(array[split_part(given,'_',1),given])) end;
    -- Extra charges sit on the visits and are not given without them.
    if given like 'charges%' then
      begin
        update bls_private.owners set permissions=held;
        raise exception 'Accepted % without the visits', given;
      exception when check_violation then null; end;
      held:=held||'visits'::text;
    end if;
    -- Seeing is part of the bargain: nothing can be given without it.
    if given like '%\_%' then
      begin
        update bls_private.owners set permissions=array[given];
        raise exception 'Accepted % alone', given;
      exception when check_violation then null; end;
    end if;
    update bls_private.owners set permissions=held;
    set local role authenticated;
    allowed:=pg_temp.allowed_now();
    reset role;
    select coalesce(array_agg(name order by name),'{}') into expected from attempts where needs && held;
    assert allowed=expected, format('%s: allowed %s, expected %s',given,allowed,expected);
  end loop;
  -- A paid visit, and one with an extra charge, are only for the admin to
  -- delete, even when a staff login holds every permission there is.
  set local role authenticated;
  for given in select guest_name from public.appointments where guest_name in ('Paid visit','Extra visit') loop
    begin
      perform public.delete_panel_record('visit',id::text,revision::text) from public.appointments where guest_name=given;
      raise exception 'Deleted %', given;
    exception when foreign_key_violation then null; end;
  end loop;
  begin
    perform public.delete_panel_record(null,null,null);
    raise exception 'Deleted an unknown record';
  exception when insufficient_privilege then null; end;
  reset role;
end $test$;

-- Logins, made and changed by the owner.
update bls_private.owners set staff_id=null,permissions='{}';
create function pg_temp.refuses(call text, why text) returns boolean language plpgsql as $$
begin
  execute 'select '||call;
  return false;
exception when raise_exception then
  if sqlerrm<>why then raise exception '% instead of %', sqlerrm, why; end if;
  return true;
end $$;
do $test$
declare
  desk constant text:='public.set_staff_access(''00000000-0000-0000-0000-0000000000a2''';
  spare uuid;
  account uuid;
  u auth.users%rowtype;
begin
  select id into spare from public.staff where name='Spare staff';
  set local role authenticated;
  assert public.active_owner();
  assert pg_temp.refuses(desk||$$,'desk@example.test','{visits}',true)$$,'Password needed');
  assert pg_temp.refuses(desk||$$,'desk@example.test','{visits}',true,'short')$$,'Invalid password');
  assert pg_temp.refuses(desk||$$,'desk@example.test','{visits}',true,repeat('é',40))$$,'Invalid password');
  assert pg_temp.refuses(desk||$$,'not an email','{visits}',true,'first password')$$,'Invalid email');
  -- The owner's own account is never handed over, nor its password touched.
  assert pg_temp.refuses(desk||$$,'OWNER@example.test','{visits}',true,'first password')$$,'Already linked');
  assert public.set_staff_access('00000000-0000-0000-0000-0000000000a2',' Desk@Example.test ','{visits,visits_add}',true,'first password');
  reset role;
  select * into strict u from auth.users where email='desk@example.test';
  account:=u.id;
  assert u.encrypted_password=extensions.crypt('first password',u.encrypted_password) and u.encrypted_password like '$2a$10$%';
  assert u.aud='authenticated' and u.role='authenticated' and u.email_confirmed_at is not null
    and u.confirmation_token='' and u.recovery_token='' and u.email_change='' and u.email_change_token_new='';
  assert (select provider='email' and provider_id=account::text and identity_data->>'email'='desk@example.test'
    from auth.identities where user_id=account);
  assert (select enabled and permissions='{visits,visits_add}' and staff_id='00000000-0000-0000-0000-0000000000a2'
    and login_email='desk@example.test' and session_key_hash=pg_catalog.sha256('key') from bls_private.owners where user_id=account);
  assert (select encrypted_password is null from auth.users where email='owner@example.test');

  -- New ticks leave the password alone and end the sessions it opened.
  insert into auth.sessions(id,user_id,created_at) values('00000000-0000-0000-0000-000000000009',account,now());
  insert into bls_private.owner_devices(session_id,user_id,started,device)
    values('00000000-0000-0000-0000-000000000009',account,now(),'Desk');
  set local role authenticated;
  perform public.set_staff_access('00000000-0000-0000-0000-0000000000a2','desk@example.test','{expenses}',true);
  reset role;
  assert (select encrypted_password=u.encrypted_password from auth.users where id=account);
  assert exists(select from bls_private.revoked where session_id='00000000-0000-0000-0000-000000000009');
  -- A forgotten password is replaced.
  set local role authenticated;
  perform public.set_staff_access('00000000-0000-0000-0000-0000000000a2','desk@example.test','{expenses}',true,'second password');
  assert pg_temp.refuses(desk||$$,'other@example.test','{visits}',true,'third password')$$,'Already linked');
  assert pg_temp.refuses(format('public.set_staff_access(%L,%L,%L,true,%L)',spare,'desk@example.test','{visits}','third password'),'Already linked');
  -- Switched off, the ticks stay for the day it is switched on again.
  perform public.set_staff_access('00000000-0000-0000-0000-0000000000a2','desk@example.test','{expenses}',false);
  reset role;
  assert (select encrypted_password=extensions.crypt('second password',encrypted_password) from auth.users where id=account);
  assert (select not enabled and permissions='{expenses}' from bls_private.owners where user_id=account);
  assert (select count(*)=1 from auth.users where email='desk@example.test')
    and not exists(select from auth.users where email='other@example.test');
end $test$;
rollback;
