-- Run by tests/schema.sh on its throwaway database, with the owner signed in.
-- Extra charges: the day they count on, the owner's totals, a staff login that
-- must see none of it, one that was given them, and what the owner's delete of
-- a visit takes with it.
begin;
set local role authenticated;
do $test$
declare
  today date:=(now() at time zone 'Asia/Kolkata')::date;
  yesterday timestamptz:=((today-1)+time '14:00') at time zone 'Asia/Kolkata';
  past uuid;
  ahead uuid;
  one uuid:=gen_random_uuid();
  before jsonb;
  after jsonb;
  view jsonb;
  wrong uuid;
  opened text;
begin
  assert public.active_owner();
  past:=public.save_customer_visit(gen_random_uuid(),'Extra test','9000000031',yesterday,
    'potli-massage',60,1699,null,null,'cash',160000,'14:45','01');
  ahead:=public.save_panel_visit(gen_random_uuid(),null,'Extra ahead','9000000032','2099-04-12 14:00+05:30',
    'potli-massage',60,1699,null,null,null,169900,'14:45','02',null);
  before:=public.today_summary();

  insert into public.extra_charges(id,appointment_id,cash_paise) values(one,past,50000);
  insert into public.extra_charges(appointment_id,cash_paise,upi_paise) values(past,20000,30000);
  insert into public.extra_charges(appointment_id,upi_paise) values(ahead,10000);
  assert (select count(*)=2 and bool_and(charged_at=yesterday) and sum(amount_paise)=100000
    from public.extra_charges where appointment_id=past), 'a past visit keeps its own day';
  assert (select charged_at=now() from public.extra_charges where appointment_id=ahead),
    'money taken ahead counts today';

  -- The owner's dashboard counts them by day, by method and by service.
  after:=public.today_summary();
  assert (after->'methods'->>'cash')::bigint=(before->'methods'->>'cash')::bigint+70000, 'cash';
  assert (after->'methods'->>'upi')::bigint=(before->'methods'->>'upi')::bigint+40000, 'upi';
  assert after->'methods'->'card'=before->'methods'->'card', 'card';
  assert (after->'money'->12->>'taken')::bigint=(before->'money'->12->>'taken')::bigint+100000, 'yesterday';
  assert (after->'money'->13->>'taken')::bigint=(before->'money'->13->>'taken')::bigint+10000, 'today';
  assert (after->'services'->0->>'taken')::bigint=(before->'services'->0->>'taken')::bigint+100000, 'service';
  assert after->'expenses_total'=before->'expenses_total' and after->'week'=before->'week';

  -- Today, the week and everything, with the list a page at a time.
  view:=public.extra_charge_summary(1);
  assert view->>'since'=today::text and view->>'until'=today::text;
  assert (view->>'cash')::int=0 and (view->>'upi')::int=10000 and (view->>'charges')::int=1;
  assert jsonb_array_length(view->'daily')=1;
  view:=public.extra_charge_summary(7);
  assert view->>'since'=(today-6)::text;
  assert (view->>'cash')::int=70000 and (view->>'upi')::int=40000;
  assert (view->>'charges')::int=3 and (view->>'visits')::int=2;
  assert jsonb_array_length(view->'daily')=7 and (view->'daily'->5->>'paise')::int=100000;
  assert view->'rows'->0->>'name'='Extra ahead' and view->'rows'->0->>'service'='Potli massage';
  assert (view->'rows'->0->>'code') is not null and not view->'rows'->0 ? 'place';
  assert jsonb_array_length(public.extra_charge_summary(7,2)->'rows')=1;
  view:=public.extra_charge_summary(null);
  assert view->>'since'=(today-1)::text and (view->>'charges')::int=3 and view->'daily'='[]'::jsonb;

  -- Corrections move the total; an empty charge is not one.
  update public.extra_charges set cash_paise=0,upi_paise=45000 where id=one;
  assert found and (select amount_paise=45000 and charged_at=yesterday from public.extra_charges where id=one);
  begin
    update public.extra_charges set upi_paise=0 where id=one;
    raise exception 'Empty charge accepted';
  exception when check_violation then null; end;
  begin
    insert into public.extra_charges(appointment_id,cash_paise,upi_paise) values(past,-100,200);
    raise exception 'Negative side accepted';
  exception when check_violation then null; end;
  begin
    insert into public.extra_charges(appointment_id,cash_paise,charged_at) values(past,100,now());
    raise exception 'Posted date accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.extra_charges(appointment_id,cash_paise) values(gen_random_uuid(),100);
    raise exception 'Unknown visit accepted';
  exception when foreign_key_violation then null; end;

  -- The owner's delete takes the visit's payments and charges with it, and
  -- every total goes back to what it was. Other visits keep theirs.
  before:=public.today_summary();
  view:=public.extra_charge_summary(null);
  wrong:=public.save_split_visit(gen_random_uuid(),null,'Extra wrong','9000000034',yesterday,
    'potli-massage',60,1699,null,null,50000,'14:45','03',false,20000,30000);
  insert into public.extra_charges(appointment_id,cash_paise,upi_paise) values(wrong,700,0),(wrong,0,900);
  assert public.today_summary()->'money' is distinct from before->'money', 'its money counts first';
  select revision::text into opened from public.appointments where id=wrong;
  update public.appointments set room_no='04' where id=wrong;
  begin
    perform public.delete_panel_record('visit',wrong::text,opened);
    raise exception 'Changed visit deleted';
  exception when raise_exception then
    if sqlerrm<>'Record changed' then raise; end if;
  end;
  assert (select count(*)=2 from public.payments where appointment_id=wrong)
    and (select count(*)=2 from public.extra_charges where appointment_id=wrong), 'a refused delete keeps the money';
  assert public.delete_panel_record('visit',wrong::text,
    (select revision::text from public.appointments where id=wrong));
  assert not exists(select from public.appointments where id=wrong)
    and not exists(select from public.payments where appointment_id=wrong)
    and not exists(select from public.extra_charges where appointment_id=wrong), 'all of it is gone';
  assert public.today_summary()-'customers'=before-'customers', 'the dashboard is back where it was';
  assert public.extra_charge_summary(null)=view, 'and so is the extra charge summary';
  delete from public.extra_charges where id=one;
  assert found and not exists(select from public.extra_charges where id=one);
end $test$;

-- The same device, now a staff login holding every permission but this one.
reset role;
insert into public.staff(id,name,phone,job_title) values
  ('00000000-0000-0000-0000-0000000000a1','Extra staff','9000000033','Receptionist');
update bls_private.owners set staff_id='00000000-0000-0000-0000-0000000000a1',
  permissions='{dashboard,visits,visits_add,visits_edit,visits_delete,customers,customers_add,customers_edit,customers_delete,
    services,services_add,services_edit,services_delete,staff,staff_add,staff_edit,staff_delete,
    expenses,expenses_add,expenses_edit,expenses_delete,website,website_add,website_edit,website_delete}';
set local role authenticated;
do $test$
declare visit uuid; touched integer;
begin
  assert not public.active_owner() and public.panel_can('visits') and public.panel_can('expenses');
  select id into visit from public.appointments where guest_name='Extra test';
  assert visit is not null, 'staff reads the visit itself';
  assert not exists(select from public.extra_charges), 'staff reads no extra charge';
  assert public.extra_charge_summary(null) is null, 'staff reads no summary';
  assert (public.today_summary()->'methods'->>'cash')::int=160000
    and (public.today_summary()->'methods'->>'upi')::int=0, 'staff totals are the payments alone';
  begin
    insert into public.extra_charges(appointment_id,cash_paise) values(visit,100);
    raise exception 'Staff added a charge';
  exception when insufficient_privilege then null; end;
  update public.extra_charges set cash_paise=1; get diagnostics touched=row_count;
  assert touched=0, 'staff changed a charge';
  delete from public.extra_charges; get diagnostics touched=row_count;
  assert touched=0, 'staff deleted a charge';
end $test$;
reset role;
do $test$ begin
  assert (select count(*)=2 from public.extra_charges), 'the rows are still there';
end $test$;

-- And one that was given them, with nothing else but the visits and dashboard.
update bls_private.owners set permissions='{dashboard,visits,charges,charges_add,charges_edit,charges_delete}';
set local role authenticated;
do $test$
declare visit uuid; one uuid:=gen_random_uuid(); touched integer;
begin
  assert not public.active_owner() and not public.panel_can('visits_edit');
  select id into visit from public.appointments where guest_name='Extra test';
  assert (select count(*)=2 and sum(amount_paise)=60000 from public.extra_charges), 'reads them';
  assert (public.extra_charge_summary(null)->>'charges')::int=2
    and public.extra_charge_summary(null)->'rows'->0->>'service'='Potli massage', 'reads the summary';
  assert (public.today_summary()->'methods'->>'cash')::int=180000
    and (public.today_summary()->'methods'->>'upi')::int=40000, 'totals carry them, as the owner sees them';
  insert into public.extra_charges(id,appointment_id,cash_paise) values(one,visit,100);
  update public.extra_charges set cash_paise=200 where id=one; get diagnostics touched=row_count;
  assert touched=1, 'changes one';
  delete from public.extra_charges where id=one; get diagnostics touched=row_count;
  assert touched=1, 'deletes one';
end $test$;
reset role;
do $test$ begin
  assert not has_table_privilege('anon','public.extra_charges','SELECT');
end $test$;
rollback;
