-- Let the counter settle a saved visit at whatever the guest hands over.
-- Staff bargain, so a booked visit is often paid at less or more than the
-- rate it was written at. Recording the payment now carries the visit amount
-- with it, the way the booking form already does for a new visit.
--
-- Re-splitting a payment that was already taken is untouched: there the money
-- is in the till and only its labels move, so the two halves must still add up.
begin;
set local lock_timeout = '5s';

-- Collect a single method for any amount, not only the exact balance.
create or replace function public.collect_visit_payment(visit uuid,
  expected_status text, method text, taken_paise bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare a public.appointments%rowtype; paid bigint;
begin
  if not public.panel_can('visits') then raise insufficient_privilege; end if;
  if method is null or method not in ('cash','upi','card')
    or taken_paise is null or taken_paise not between 1 and 99999999999
    then raise exception 'Invalid amount'; end if;
  select * into a from public.appointments where id=visit for update;
  if not found or a.status is distinct from expected_status
    or a.status not in ('booked','in_progress','completed')
    then raise exception 'Visit changed'; end if;
  select coalesce(sum(p.amount_paise),0) into paid
    from public.payments p where p.appointment_id=visit;
  if paid>=a.amount_paise then raise exception 'Already paid'; end if;
  insert into public.payments(appointment_id,amount_paise,method)
    values(visit,taken_paise,method);
  if a.amount_paise is distinct from paid+taken_paise then
    update public.appointments set amount_paise=paid+taken_paise where id=visit;
  end if;
  return true;
end $$;
revoke all on function public.collect_visit_payment(uuid,text,text,bigint) from public,anon;
grant execute on function public.collect_visit_payment(uuid,text,text,bigint) to authenticated;

-- The same for cash and online together, on a payment not yet taken.
create or replace function bls_private.split_visit_payment(visit uuid, expected_status text,
  cash_paise bigint, upi_paise bigint, previous jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  bill bigint;
  paid bigint;
  snapshot jsonb;
  ids uuid[];
  receipt_time timestamptz;
begin
  if auth.uid() is null or public.panel_can('visits') is not true
    or (previous is not null and public.active_owner() is not true)
    then raise insufficient_privilege; end if;
  if cash_paise is null or upi_paise is null or cash_paise not between 1 and 99999999999
    or upi_paise not between 1 and 99999999999 then raise exception 'Invalid split'; end if;

  -- Serialize with change_visit, correct_panel_payment and price changes.
  select a.amount_paise into bill from public.appointments a
    where a.id=visit and a.status=expected_status and a.status in ('booked','in_progress','completed')
    for update;
  if bill is null then raise exception 'Visit changed'; end if;
  if previous is null then
    select coalesce(sum(p.amount_paise),0) into paid from public.payments p where p.appointment_id=visit;
    if paid>=bill then raise exception 'Already paid'; end if;
    if paid+cash_paise+upi_paise>99999999999 then raise exception 'Invalid split'; end if;
    insert into public.payments(appointment_id,amount_paise,method)
      values (visit,cash_paise,'cash'),(visit,upi_paise,'upi');
    if bill is distinct from paid+cash_paise+upi_paise then
      update public.appointments set amount_paise=paid+cash_paise+upi_paise where id=visit;
    end if;
  else
    -- Reallocate an existing payment without changing its total or recording it again.
    -- Compare ids, methods and amounts under lock. Receipt order from PostgREST can vary.
    perform 1 from public.payments p where p.appointment_id=visit for update;
    select sum(p.amount_paise),array_agg(p.id order by p.method,p.id),min(p.paid_at),
      jsonb_agg(jsonb_build_object('id',p.id,'method',p.method,'amount_paise',p.amount_paise))
      into paid,ids,receipt_time,snapshot from public.payments p where p.appointment_id=visit;
    if snapshot is null or cardinality(ids) not in (1,2)
      or not (snapshot @> previous and previous @> snapshot)
      or jsonb_array_length(previous)<>cardinality(ids)
      then raise exception 'Record changed'; end if;
    if cash_paise+upi_paise<>paid then raise exception 'Invalid split'; end if;
    update public.payments set method='cash',amount_paise=cash_paise where id=ids[1];
    if cardinality(ids)=1 then
      insert into public.payments(appointment_id,amount_paise,method,paid_at)
        values (visit,upi_paise,'upi',receipt_time);
    else
      update public.payments set method='upi',amount_paise=upi_paise where id=ids[2];
    end if;
  end if;
  return true;
end $$;

commit;
notify pgrst,'reload schema';
