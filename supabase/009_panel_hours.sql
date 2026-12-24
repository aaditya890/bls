-- Extend only private panel start times. Midnight is 00:00 on the next date.
-- The public request_appointment function retains its advertised hours.
begin;

create or replace function bls_private.panel_start_allowed(slot timestamptz)
returns boolean language sql stable strict set search_path='' as $$
  select (slot at time zone 'Asia/Kolkata')::time >= time '11:00'
      or (slot at time zone 'Asia/Kolkata')::time = time '00:00'
$$;
revoke all on function bls_private.panel_start_allowed(timestamptz) from public,anon,authenticated;

create or replace function public.panel_book(pending_id uuid, guest text, mobile text, slot timestamptz,
    service text, duration_minutes integer, expected_price integer, customer uuid, therapist uuid, paid_by text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  person uuid;
  result uuid;
  requested_phone text;
  rate integer;
  title_snapshot text;
  walk_in boolean := slot is null and pending_id is null;
  finish timestamptz;
begin
  if not public.panel_can('visits') then raise insufficient_privilege; end if;
  if walk_in then slot:=date_trunc('minute',now()); end if;
  finish:=slot+make_interval(mins=>duration_minutes);
  if slot is null or not isfinite(slot) or (not walk_in and slot<=now())
    or not bls_private.panel_start_allowed(slot)
    or date_trunc('minute',slot)<>slot then raise exception 'Invalid time'; end if;
  if pending_id is not null then
    select a.guest_name,a.guest_phone into guest,mobile from public.appointments a
      where a.id=pending_id and a.status='pending' for update;
    if not found then raise exception 'Not pending'; end if;
    requested_phone:=mobile;
  end if;
  if customer is not null then
    select c.id,c.name,c.phone into person,guest,mobile from public.customers c where c.id=customer for share;
    if not found or (requested_phone is not null and mobile<>requested_phone)
      then raise exception 'Customer mismatch'; end if;
  end if;
  if guest is null or length(btrim(guest)) not between 2 and 80
    or mobile is null or mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Invalid contact'; end if;
  if therapist is not null then
    perform 1 from public.staff where id=therapist and active for share;
    if not found then raise exception 'Inactive staff'; end if;
  end if;
  select s.title,case when duration_minutes=s.minutes then s.price
    when duration_minutes=s.extended_minutes then s.extended_price end into title_snapshot,rate
    from public.services s where s.slug=service and s.published for share;
  if rate is null or rate is distinct from expected_price then raise exception 'Rate changed'; end if;
  perform pg_advisory_xact_lock(hashtext(mobile));
  if person is null then
    select c.id into person from public.customers c where c.phone=mobile and lower(c.name)=lower(btrim(guest))
      order by c.created_at,c.id limit 1;
    if person is null then
      insert into public.customers(name,phone) values(btrim(guest),mobile) returning id into person;
    end if;
  end if;
  if pending_id is null then
    insert into public.appointments(customer_id,guest_name,guest_phone,starts_at,ends_at,
      service_slug,service_title,staff_id,amount_paise,status,source)
      values(person,btrim(guest),mobile,slot,finish,service,title_snapshot,therapist,rate::bigint*100,'booked','admin')
      returning id into result;
  else
    update public.appointments set customer_id=person,starts_at=slot,ends_at=finish,
      service_slug=service,service_title=title_snapshot,staff_id=therapist,amount_paise=rate::bigint*100,status='booked'
      where id=pending_id and status='pending' returning id into result;
  end if;
  if paid_by is not null and rate>0 then
    insert into public.payments(appointment_id,amount_paise,method) values(result,rate::bigint*100,paid_by);
  end if;
  return result;
end $$;

create or replace function public.change_visit(visit uuid, operation text, expected_status text, slot timestamptz, paid_by text, therapist uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare a public.appointments%rowtype; due bigint;
begin
  if not public.panel_can('visits') then raise insufficient_privilege; end if;
  select * into a from public.appointments where id=visit for update;
  if not found or a.status is distinct from expected_status then raise exception 'Visit changed'; end if;
  if operation='pay' and a.status in ('booked','in_progress','completed') then
    select a.amount_paise-coalesce(sum(p.amount_paise),0) into due from public.payments p where p.appointment_id=visit;
    if due<=0 then raise exception 'Already paid'; end if;
    insert into public.payments(appointment_id,amount_paise,method) values(visit,due,paid_by);
  elsif operation='move' and a.status in ('pending','booked') then
    if slot is null or not isfinite(slot) or slot<=now()
      or not bls_private.panel_start_allowed(slot)
      or date_trunc('minute',slot)<>slot then raise exception 'Invalid time'; end if;
    update public.appointments set starts_at=slot,ends_at=slot+(a.ends_at-a.starts_at) where id=visit;
  elsif operation='assign' and a.status='booked' then
    if therapist is not null and not exists(select from public.staff where id=therapist and active)
      then raise exception 'Inactive staff'; end if;
    update public.appointments set staff_id=therapist where id=visit;
  elsif (operation='cancelled' and a.status in ('pending','booked'))
      or (operation='completed' and a.status in ('booked','in_progress'))
      or (operation='no_show' and a.status='booked') then
    update public.appointments set status=operation where id=visit;
  else raise exception 'Visit changed';
  end if;
  return true;
end $$;

-- Fail the transaction if the panel limits or the public cutoff have changed unexpectedly.
do $check$
begin
  if exists (
    select from (values ('10:59',false),('11:00',true),('22:00',true),
      ('23:59',true),('00:00',true),('00:01',false)) cases(t,expected)
    where bls_private.panel_start_allowed(('2099-01-01 '||t||':00+05:30')::timestamptz)
      is distinct from expected
  ) then raise exception 'Invalid panel hours'; end if;
  begin
    perform public.request_appointment('Hours check','9000000000','2099-01-01 22:00:00+05:30'::timestamptz,null::text);
    raise exception 'Public cutoff missing';
  exception when raise_exception then
    if sqlerrm <> 'Invalid time' then raise; end if;
  end;
end $check$;
commit;
