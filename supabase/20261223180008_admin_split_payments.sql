-- Cash and UPI stay separate receipts. Both amounts and the visit commit together.
set local lock_timeout = '5s';

create function bls_private.split_visit_payment(visit uuid, expected_status text,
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
    if cash_paise+upi_paise<>bill-paid then raise exception 'Invalid split'; end if;
    insert into public.payments(appointment_id,amount_paise,method)
      values (visit,cash_paise,'cash'),(visit,upi_paise,'upi');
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
revoke all on function bls_private.split_visit_payment(uuid,text,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function bls_private.split_visit_payment(uuid,text,bigint,bigint,jsonb) to authenticated;

create function public.split_visit_payment(visit uuid, expected_status text,
  cash_paise bigint, upi_paise bigint, previous jsonb)
returns boolean language sql security invoker set search_path = ''
begin atomic
  select bls_private.split_visit_payment($1,$2,$3,$4,$5);
end;
revoke all on function public.split_visit_payment(uuid,text,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.split_visit_payment(uuid,text,bigint,bigint,jsonb) to authenticated;

-- Reuse the booking flows' permission, request-id, time, price and guest checks.
create function public.save_split_visit(request_id uuid,pending_id uuid,guest text,mobile text,
  slot timestamptz,service text,duration_minutes integer,expected_price integer,customer uuid,
  therapist uuid,agreed_paise bigint,out_clock time,room text,completed boolean,
  cash_paise bigint,upi_paise bigint)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare result uuid;
begin
  if auth.uid() is null or public.panel_can('visits') is not true then raise insufficient_privilege; end if;
  if completed is null or (completed and pending_id is not null) then raise exception 'Visit changed'; end if;
  if cash_paise is null or upi_paise is null or cash_paise not between 1 and 99999999999
    or upi_paise not between 1 and 99999999999 then raise exception 'Invalid split'; end if;
  if cash_paise+upi_paise is distinct from agreed_paise then raise exception 'Invalid split'; end if;
  if completed then
    result:=public.save_customer_visit(request_id,guest,mobile,slot,service,duration_minutes,
      expected_price,customer,therapist,null,agreed_paise,out_clock,room);
  else
    result:=public.save_panel_visit(request_id,pending_id,guest,mobile,slot,service,duration_minutes,
      expected_price,customer,therapist,null,agreed_paise,out_clock,room,null);
  end if;
  perform public.split_visit_payment(result,case when completed then 'completed' else 'booked' end,
    cash_paise,upi_paise,null);
  return result;
end $$;
revoke all on function public.save_split_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,bigint,time,text,boolean,bigint,bigint) from public,anon,authenticated;
grant execute on function public.save_split_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,bigint,time,text,boolean,bigint,bigint) to authenticated;
notify pgrst,'reload schema';
