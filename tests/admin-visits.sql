-- Run only on a disposable 001–011 database under a registered test admin.
-- Seed an existing customer and an expense before 011 to exercise the backfill.
begin;
set local role anon;
select public.request_appointment('Web guest','9777777777','2099-02-01 14:15+05:30','potli-massage');
set local role authenticated;
do $test$
declare a public.appointments%rowtype; first_receipt uuid; request uuid:=gen_random_uuid();
  gid uuid; nid uuid; e public.expenses%rowtype;
begin
  assert public.active_owner() and public.panel_access()->>'admin_schema'='11';
  assert not has_table_privilege('anon','public.expense_names','SELECT');
  assert not has_table_privilege('authenticated','public.expense_names','DELETE');
  assert (select min(code) from public.customers)=1000;
  assert (select count(*) from public.panel_customers('1000',null,null,false,8) where code=1000)=1;
  assert not exists(select from public.expenses where expense_name_id is null);
  select * into strict a from public.appointments where guest_phone='9777777777' and status='pending';
  assert a.code>0 and a.source='website' and a.amount_paise is null;
  perform public.edit_panel_visit_details(a.id,a.revision,'Website guest','9777777777',null,null,null,null,null,
    null,null,null,null,null);
  perform public.save_panel_visit(gen_random_uuid(),a.id,null,null,a.starts_at,
    'potli-massage',60,1699,null,null,'cash',134000,'15:00','Suite',null);
  assert (select amount_paise=134000 and code=a.code and source='website' and guest_name='Website guest'
    from public.appointments where id=a.id);
  begin
    perform public.edit_panel_visit_details(a.id,a.revision,'Website guest','9777777777',null,null,null,null,null,
      154000,null,null,null,null);
    raise exception 'A stale edit unexpectedly succeeded';
  exception when raise_exception then assert sqlerrm='Visit changed'; end;

  perform public.save_panel_visit(request,null,'Test Visitor','9666666666','2099-01-01 23:45+05:30',
    'potli-massage',60,1699,null,null,'upi',155050,'00:30','B-12','Sample therapist');
  select * into strict a from public.appointments where booking_request_id=request;
  assert a.ends_at=a.starts_at+interval '45 minutes' and a.amount_paise=155050 and
    a.code>0 and a.room_no='B-12' and a.therapist_name='Sample therapist' and a.treatment_minutes=60;
  select id into strict first_receipt from public.payments where appointment_id=a.id and amount_paise=155050;
  begin
    perform public.save_panel_visit(request,null,'Test Visitor','9666666666','2099-01-01 23:45+05:30',
      'potli-massage',60,1699,null,null,'upi',155050,'00:30','B-12',null);
    raise exception 'Duplicate saved';
  exception when raise_exception then assert sqlerrm='Already saved'; end;
  begin
    perform public.edit_panel_visit_details(a.id,a.revision,'Test Visitor','9666666666',null,null,null,null,null,
      135000,'00:45',null,null,null);
    raise exception 'Invalid price accepted';
  exception when raise_exception then assert sqlerrm='Payment exceeds rate'; end;
  perform public.edit_panel_visit_details(a.id,a.revision,'Test Guest','9666666666',null,null,null,null,null,
    135000,'00:45','04',null,first_receipt);
  assert (select amount_paise=135000 and ends_at=starts_at+interval '60 minutes' and code=a.code and room_no='04'
          from public.appointments where id=a.id);
  assert (select amount_paise=135000 from public.payments where id=first_receipt);
  assert (select price=1699 from public.services where slug='potli-massage');
  assert (select name='Test Guest' from public.customers where id=a.customer_id);
  perform public.save_panel_visit(gen_random_uuid(),null,null,null,'2099-01-03 14:30+05:30',
    'potli-massage',60,1699,a.customer_id,null,null,200000,null,null,null);
  assert (select count(*) from public.appointments where customer_id=a.customer_id)=2;
  assert (select ends_at-starts_at=interval '45 minutes' from public.appointments where customer_id=a.customer_id and id<>a.id);
  insert into public.expense_groups(name) values('QA supplies') returning id into gid;
  insert into public.expense_names(name,group_id) values('Towels',gid) returning id into nid;
  insert into public.expenses(expense_name_id,amount_paise,spent_at,remark)
    values(nid,9500,'2099-01-01 10:33+05:30','Test') returning * into e;
  assert e.code>0 and e.group_id=gid and e.label='Towels' and e.remark='Test';
  begin
    perform public.delete_panel_record('expense_name',nid::text,'Towels');
    raise exception 'Linked expense name removed';
  exception when foreign_key_violation then null; end;
  update public.expense_names set name='Clean towels',group_id=(select id from public.expense_groups where name='Supplies') where id=nid;
  assert (select group_id<>gid and label='Clean towels' from public.expenses where id=e.id);
  assert public.delete_panel_record('expense',e.id::text,'Clean towels/9500');
  assert public.delete_panel_record('expense_name',nid::text,'Clean towels');
  assert public.delete_panel_record('group',gid::text,'QA supplies');
end $test$;
-- Simulate a separate expense-only login using this fixture's user.
reset role;
with s as (insert into public.staff(name) values('Expense staff') returning id)
update bls_private.owners set staff_id=s.id,permissions=array['expenses'] from s where user_id=auth.uid();
set local role authenticated;
do $staff$
declare gid uuid; nid uuid;
begin
  assert not public.active_owner() and public.panel_can('expenses') and not public.panel_can('visits');
  assert not exists(select from public.panel_customers('',null,null,false,8));
  begin
    perform public.save_panel_visit(gen_random_uuid(),null,'Staff','9555555555','2099-09-01 15:30+05:30',
      'potli-massage',60,1699,null,null,null,140000,'16:15',null,null);
    raise exception 'Staff exceeded permissions';
  exception when insufficient_privilege then null; end;
  insert into public.expense_groups(name) values('QA staff') returning id into gid;
  insert into public.expense_names(name,group_id) values('Lunch',gid) returning id into nid;
  insert into public.expenses(expense_name_id,amount_paise) values(nid,9500);
  assert exists(select from public.expenses where expense_name_id=nid and group_id=gid);
  begin
    perform public.delete_panel_record('expense_name',nid::text,'Lunch');
    raise exception 'Staff deleted a protected record';
  exception when insufficient_privilege then null; end;
end $staff$;
rollback;
