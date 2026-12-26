-- Run by tests/schema.sh on its throwaway database, with the owner signed in.
-- A staff login that may only see appointments, one that may also change them
-- and one that may also delete them. Each is refused whatever it was not given.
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
end $test$;

-- The same device, now a staff login.
reset role;
insert into public.staff(id,name,phone,job_title) values
  ('00000000-0000-0000-0000-0000000000a2','Desk staff','9000000054','Receptionist');
update bls_private.owners set staff_id='00000000-0000-0000-0000-0000000000a2',permissions='{visits}';

-- Neither changing nor deleting can be given without seeing.
do $test$
declare areas text[];
begin
  foreach areas slice 1 in array array[['visits_edit','services'],['visits_delete','services']] loop
    begin
      update bls_private.owners set permissions=areas;
      raise exception 'Accepted % without visits', areas;
    exception when check_violation then null; end;
  end loop;
end $test$;

-- Every way there is to write a visit, its guest or its payment, tried with
-- arguments that would go through. Returns the ones that were not refused.
create function pg_temp.writes_allowed() returns text[] language plpgsql as $$
declare
  a public.appointments%rowtype;
  attempt record;
  allowed text[]:='{}';
begin
  select * into strict a from public.appointments where guest_name='Unpaid visit';
  for attempt in select * from (values
    ('save_panel_booking',format('public.save_panel_booking(gen_random_uuid(),null,%L,%L,%L,%L,60,1699,null,null,null)',
      'New guest','9000000055','2099-05-01 14:00+05:30','potli-massage')),
    ('panel_book',format('public.panel_book(null,%L,%L,%L,%L,60,1699,null,null,null)',
      'New guest','9000000055','2099-05-02 14:00+05:30','potli-massage')),
    ('save_panel_visit',format('public.save_panel_visit(gen_random_uuid(),null,%L,%L,%L,%L,60,1699,null,null,null,169900,%L,null,null)',
      'New guest','9000000055','2099-05-03 14:00+05:30','potli-massage','14:45')),
    ('save_customer_visit',format('public.save_customer_visit(gen_random_uuid(),%L,%L,date_trunc(%L,now()),%L,60,1699,null,null,null,169900,null,null)',
      'New guest','9000000055','minute','potli-massage')),
    ('save_split_visit',format('public.save_split_visit(gen_random_uuid(),null,%L,%L,%L,%L,60,1699,null,null,169900,%L,null,false,100000,69900)',
      'New guest','9000000055','2099-05-04 14:00+05:30','potli-massage','14:45')),
    ('change_visit',format('public.change_visit(%L,%L,%L,%L,null,null)',a.id,'move','booked','2099-04-13 14:00+05:30')),
    ('collect_visit_payment',format('public.collect_visit_payment(%L,%L,%L,169900)',a.id,'booked','upi')),
    ('split_visit_payment',format('public.split_visit_payment(%L,%L,100000,69900,null)',a.id,'booked')),
    ('edit_panel_customer',format('public.edit_panel_customer(%L,%L,%L,%L,%L)',a.customer_id,a.guest_name,a.guest_phone,'Renamed',a.guest_phone)),
    ('edit_panel_visit',format('public.edit_panel_visit(%L,%L,null,null,null,null,null,null,null)',a.id,a.revision)),
    ('edit_panel_visit_details',format('public.edit_panel_visit_details(%L,%L,%L,%L,null,null,null,null,null,180000,%L,null,null,null)',
      a.id,a.revision,a.guest_name,a.guest_phone,'14:45'))
  ) v(name,call) loop
    begin
      execute 'select '||attempt.call;
      raise exception using errcode='ZZ001';
    exception
      when insufficient_privilege then null;
      when sqlstate 'ZZ001' then allowed:=allowed||attempt.name;
    end;
  end loop;
  return allowed;
end $$;

-- One delete, undone again. Returns what happened to it.
create function pg_temp.try_delete(kind text, record_key text, expected text)
returns text language plpgsql as $$
begin
  perform public.delete_panel_record(kind,record_key,expected);
  raise exception using errcode='ZZ001';
exception
  when insufficient_privilege then return 'refused';
  when foreign_key_violation then return 'linked';
  when sqlstate 'ZZ001' then return 'deleted';
end $$;
create function pg_temp.delete_visit(guest text) returns text language sql as $$
  select pg_temp.try_delete('visit',id::text,coalesce(revision::text,'')) from public.appointments where guest_name=guest
$$;

-- View alone.
set local role authenticated;
do $test$
begin
  assert (select count(*)=3 from public.appointments) and (select count(*)=1 from public.payments)
    and (select count(*)=3 from public.panel_customers('',null,null,false,8)), 'view reads the lists';
  assert pg_temp.writes_allowed()='{}', 'view wrote with '||pg_temp.writes_allowed()::text;
  assert pg_temp.delete_visit('Unpaid visit')='refused', 'view deleted a visit';
end $test$;

-- View and edit, which is what every staff login with visits had before.
reset role;
update bls_private.owners set permissions='{visits,visits_edit}';
set local role authenticated;
do $test$
begin
  assert cardinality(pg_temp.writes_allowed())=11, 'edit was only allowed '||pg_temp.writes_allowed()::text;
  assert pg_temp.delete_visit('Unpaid visit')='refused', 'edit deleted a visit';
end $test$;

-- View and delete.
reset role;
update bls_private.owners set permissions='{visits,visits_delete}';
set local role authenticated;
do $test$
declare touched integer; person public.customers%rowtype;
begin
  assert pg_temp.writes_allowed()='{}', 'delete wrote with '||pg_temp.writes_allowed()::text;
  assert pg_temp.delete_visit('Unpaid visit')='deleted', 'delete was refused';
  assert pg_temp.delete_visit('Paid visit')='linked', 'a paid visit was deleted';
  assert pg_temp.delete_visit('Extra visit')='linked', 'a visit with an extra charge was deleted';
  -- Deleting visits opens no other deletion, and never an extra charge.
  select * into strict person from public.customers where name='Unpaid visit';
  assert pg_temp.try_delete('customer',person.id::text,person.name||'/'||person.phone)='refused';
  assert pg_temp.try_delete('service','potli-massage','Potli massage')='refused';
  assert pg_temp.try_delete(null,null,null)='refused';
  begin
    perform public.correct_panel_payment((select id from public.payments),
      (select appointment_id from public.payments),'cash',null);
    raise exception 'Staff deleted a payment';
  exception when insufficient_privilege then null; end;
  assert not exists(select from public.extra_charges), 'staff reads no extra charge';
  delete from public.extra_charges; get diagnostics touched=row_count;
  assert touched=0, 'staff deleted a charge';
end $test$;
rollback;
