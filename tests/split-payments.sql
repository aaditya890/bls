-- Use only on a disposable migrated database with a registered test admin.
-- Requires the standard published Potli massage at the original 60 minute rate.
begin;
set local role authenticated;
do $test$
declare
  request uuid:=gen_random_uuid();
  booking uuid;
  completed_visit uuid;
  before_edit jsonb;
begin
  assert public.active_owner();
  assert not has_function_privilege('anon','public.split_visit_payment(uuid,text,bigint,bigint,jsonb)','EXECUTE');
  booking:=public.save_split_visit(request,null,'Split test','9000000030','2099-04-12 14:00+05:30',
    'potli-massage',60,1699,null,null,100000,'14:45','01',false,20000,80000);
  assert (select status='booked' and amount_paise=100000 from public.appointments where id=booking);
  assert (select count(*)=2 and sum(amount_paise)=100000 and sum(amount_paise) filter(where method='upi')=80000
    from public.payments where appointment_id=booking);
  begin
    perform public.split_visit_payment(booking,'booked',20000,80000,null);
    raise exception 'Duplicate payment accepted';
  exception when raise_exception then assert sqlerrm='Already paid'; end;
  select jsonb_agg(jsonb_build_object('id',id,'method',method,'amount_paise',amount_paise) order by method desc)
    into before_edit from public.payments where appointment_id=booking;
  begin
    perform public.split_visit_payment(booking,'booked',20000,79999,before_edit);
    raise exception 'Wrong total accepted';
  exception when raise_exception then assert sqlerrm='Invalid split'; end;
  perform public.split_visit_payment(booking,'booked',25001,74999,before_edit);
  begin
    perform public.split_visit_payment(booking,'booked',50000,50000,before_edit);
    raise exception 'Stale correction accepted';
  exception when raise_exception then assert sqlerrm='Record changed'; end;
  assert (select count(*)=2 and sum(amount_paise)=100000 and sum(amount_paise) filter(where method='cash')=25001
    from public.payments where appointment_id=booking);
  completed_visit:=public.save_customer_visit(gen_random_uuid(),'Split test','9000000030','2025-01-01 14:00+05:30',
    'potli-massage',60,1699,null,null,null,100000,'14:45','01');
  begin
    perform public.split_visit_payment(completed_visit,'completed',0,100000,null);
    raise exception 'Zero side accepted';
  exception when raise_exception then assert sqlerrm='Invalid split'; end;
  assert not exists(select from public.payments where appointment_id=completed_visit);
  perform public.split_visit_payment(completed_visit,'completed',20000,80000,null);
  assert (select count(*)=2 and sum(amount_paise)=100000 from public.payments where appointment_id=completed_visit);
end $test$;
rollback;
