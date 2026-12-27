-- Run by tests/schema.sh on its throwaway database, with the owner signed in.
-- The counter may save a guest who gave no number. Such guests are never
-- joined to one another by name, and the website still asks for a number.
begin;
set local role anon;
select public.request_appointment('Web guest','9000000061','2099-04-12 15:00+05:30','potli-massage');
set local role authenticated;
do $test$
declare
  slot constant timestamptz:='2099-04-12 14:00+05:30';
  earlier timestamptz:=date_trunc('minute',now()-interval '1 hour');
  first_visit public.appointments%rowtype;
  second_visit public.appointments%rowtype;
  walk_in public.appointments%rowtype;
  request public.appointments%rowtype;
  made uuid;
  bad text;
begin
  assert public.active_owner();
  -- Two guests with one name, at the same time, neither with a number.
  made:=public.save_panel_visit(gen_random_uuid(),null,'Rahul',null,slot,
    'potli-massage',60,1699,null,null,'cash',169900,'14:45','01',null);
  select * into strict first_visit from public.appointments where id=made;
  made:=public.save_panel_visit(gen_random_uuid(),null,'Rahul',null,slot,
    'potli-massage',60,1699,null,null,'upi',169900,'14:45','02',null);
  select * into strict second_visit from public.appointments where id=made;
  assert first_visit.guest_phone is null and second_visit.guest_phone is null;
  assert first_visit.customer_id<>second_visit.customer_id, 'two guests without a number were joined';

  -- The other ways in: Cash + UPI, a walk-in, and a finished visit.
  made:=public.save_split_visit(gen_random_uuid(),null,'Split guest',null,null,
    'potli-massage',60,1699,null,null,169900,null,null,false,100000,69900);
  select * into strict walk_in from public.appointments where id=made;
  assert walk_in.guest_phone is null and (select count(*) from public.payments where appointment_id=made)=2;
  made:=public.save_customer_visit(gen_random_uuid(),'Rahul',null,earlier,
    'potli-massage',60,1699,null,null,'cash',169900,null,null);
  assert (select customer_id not in (first_visit.customer_id,second_visit.customer_id)
    from public.appointments where id=made), 'a finished visit was joined by name';

  -- Picking the guest from the directory does join the visit to them.
  made:=public.save_panel_visit(gen_random_uuid(),null,null,null,'2099-04-14 14:00+05:30',
    'potli-massage',60,1699,first_visit.customer_id,null,'cash',169900,'14:45','01',null);
  assert (select customer_id=first_visit.customer_id and guest_name='Rahul' and guest_phone is null
    from public.appointments where id=made);
  made:=public.save_customer_visit(gen_random_uuid(),null,null,earlier,
    'potli-massage',60,1699,first_visit.customer_id,null,'cash',169900,null,null);
  assert (select customer_id=first_visit.customer_id from public.appointments where id=made);
  assert (select count(*) from public.panel_customers('Rahul',null,null,false,8))=3;

  -- A number that is given still has to be a real one, and a name is needed.
  foreach bad in array array['','12345','5000000000'] loop
    begin
      perform public.save_panel_visit(gen_random_uuid(),null,'Wrong number',bad,slot,
        'potli-massage',60,1699,null,null,'cash',169900,'14:45','01',null);
      assert false, 'accepted the number '||bad;
    exception when raise_exception then assert sqlerrm='Invalid contact', sqlerrm; end;
  end loop;
  begin
    perform public.save_panel_visit(gen_random_uuid(),null,null,null,slot,
      'potli-massage',60,1699,null,null,'cash',169900,'14:45','01',null);
    assert false, 'accepted a guest without a name';
  exception when raise_exception then assert sqlerrm='Invalid contact', sqlerrm; end;

  -- Guests with a number are still matched on it.
  perform public.save_panel_visit(gen_random_uuid(),null,'Known guest','9000000062',slot,
    'potli-massage',60,1699,null,null,'cash',169900,'14:45','03',null);
  perform public.save_panel_visit(gen_random_uuid(),null,'known guest','9000000062','2099-04-15 14:00+05:30',
    'potli-massage',60,1699,null,null,'cash',169900,'14:45','03',null);
  assert (select count(*) from public.customers where phone='9000000062')=1;

  -- Edit the visit alone, then give the guest a number, then take it away.
  assert public.edit_panel_visit_details(first_visit.id,first_visit.revision,'Rahul',null,null,null,null,null,null,
    180000,'14:45','04',null,null);
  assert (select amount_paise=180000 and guest_phone is null from public.appointments where id=first_visit.id);
  assert public.edit_panel_customer(first_visit.customer_id,'Rahul',null,'Rahul','9000000063');
  assert (select count(*) from public.appointments
    where customer_id=first_visit.customer_id and guest_phone='9000000063')=3;
  assert public.edit_panel_customer(first_visit.customer_id,'Rahul','9000000063','Rahul S',null);
  assert not exists(select from public.appointments
    where customer_id=first_visit.customer_id and guest_phone is not null);
  begin
    perform public.edit_panel_customer(first_visit.customer_id,'Rahul S','9000000063','Rahul',null);
    assert false, 'a stale number was accepted';
  exception when raise_exception then assert sqlerrm='Record changed', sqlerrm; end;

  -- A website request keeps its number and is not linked to a guest without one.
  select * into strict request from public.appointments where guest_phone='9000000061' and status='pending';
  begin
    perform public.save_panel_visit(gen_random_uuid(),request.id,null,null,request.starts_at,
      'potli-massage',60,1699,first_visit.customer_id,null,null,169900,'15:45','01',null);
    assert false, 'a request was linked to a guest without a number';
  exception when raise_exception then assert sqlerrm='Customer mismatch', sqlerrm; end;
  begin
    perform public.edit_panel_visit_details(request.id,request.revision,'Web guest',null,null,null,null,null,null,
      null,null,null,null,null);
    assert false, 'a request lost its number';
  exception when raise_exception then assert sqlerrm='Invalid contact', sqlerrm; end;
  perform public.save_panel_visit(gen_random_uuid(),request.id,null,null,request.starts_at,
    'potli-massage',60,1699,null,null,null,169900,'15:45','01',null);
  assert (select guest_phone='9000000061' and status='booked' from public.appointments where id=request.id);
end $test$;
reset role;
-- A customer without a number or a visit can be deleted.
insert into public.customers(id,name) values('00000000-0000-0000-0000-0000000000c1','No visits');
set local role authenticated;
do $test$
begin
  assert public.delete_panel_record('customer','00000000-0000-0000-0000-0000000000c1','No visits/');
end $test$;
set local role anon;
do $test$
begin
  perform public.request_appointment('Web guest',null,'2099-04-12 16:00+05:30','potli-massage');
  assert false, 'the website accepted a request without a number';
exception when raise_exception then assert sqlerrm='Invalid contact', sqlerrm; end $test$;
rollback;
