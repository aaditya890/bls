-- Customers records visits already made. Appointments still schedules future visits.
set local lock_timeout = '5s';
alter table public.staff add constraint staff_job_title_choices
  check (job_title in ('Therapist','Receptionist','Manager')) not valid;
alter table public.appointments add constraint visit_room_choices
  check (room_no in ('01','02','03','04','05','06','07','08','09','10')) not valid;

-- Apply the filter before ordering and pagination, including for staff with visits-only access.
create function bls_private.therapist_directory() returns table(id uuid,name text)
language sql stable security definer set search_path='' as $$
  select s.id,s.name from public.staff s
  where s.active and s.job_title='Therapist' and (select auth.uid()) is not null
    and (select public.panel_can('visits'))
  order by s.name,s.id
$$;
revoke all on function bls_private.therapist_directory() from public,anon,authenticated;
grant execute on function bls_private.therapist_directory() to authenticated;
create or replace function public.staff_directory() returns table(id uuid,name text)
language sql stable security invoker set search_path=''
begin atomic
  select t.id,t.name from bls_private.therapist_directory() t;
end;
revoke all on function public.staff_directory() from public,anon;
grant execute on function public.staff_directory() to authenticated;

-- Check again at save time in case a profile changed while the form was open.
-- Keep historical assignments intact when editing unrelated visit details.
create function bls_private.check_visit_therapist() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.therapist_name is not null and
     (tg_op='INSERT' or new.therapist_name is distinct from old.therapist_name) then
    raise exception 'Inactive staff';
  end if;
  if new.staff_id is not null and (tg_op='INSERT' or new.staff_id is distinct from old.staff_id) then
    perform 1 from public.staff s where s.id=new.staff_id and s.active
      and s.job_title='Therapist' for share;
    if not found then raise exception 'Inactive staff'; end if;
  end if;
  return new;
end $$;
revoke all on function bls_private.check_visit_therapist() from public,anon,authenticated;
create trigger check_visit_therapist before insert or update of staff_id,therapist_name
  on public.appointments for each row execute function bls_private.check_visit_therapist();

-- A single transaction for the guest, completed visit and optional receipt.
-- Use the same locks and request key as the existing appointment flow.
create function bls_private.save_customer_visit(request_id uuid,guest text,mobile text,
  slot timestamptz,service text,duration_minutes integer,expected_price integer,customer uuid,
  therapist uuid,paid_by text,agreed_paise bigint,out_clock time,room text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  person uuid;
  result uuid;
  rate integer;
  title_snapshot text;
begin
  if auth.uid() is null or not public.panel_can('visits') or request_id is null
    then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(8008,hashtext(request_id::text));
  if exists(select from public.appointments a where a.booking_request_id=request_id)
    then raise exception 'Already saved'; end if;
  if slot is null or not isfinite(slot) or slot>now() or not bls_private.panel_start_allowed(slot)
    or date_trunc('minute',slot)<>slot
    or (not public.active_owner() and (slot at time zone 'Asia/Kolkata')::date
      <> (now() at time zone 'Asia/Kolkata')::date)
    then raise exception 'Invalid time'; end if;
  if agreed_paise is null or agreed_paise not between 0 and 99999999999
    or (paid_by is not null and (agreed_paise=0 or paid_by not in ('cash','upi','card')))
    then raise exception 'Invalid amount'; end if;
  if customer is not null then
    select c.id,c.name,c.phone into person,guest,mobile from public.customers c
      where c.id=customer for share;
    if not found then raise exception 'Customer mismatch'; end if;
  end if;
  if guest is null or length(btrim(guest)) not between 2 and 80
    or mobile is null or mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Invalid contact'; end if;
  select s.title,case when duration_minutes=s.minutes then s.price
    when duration_minutes=s.extended_minutes then s.extended_price end into title_snapshot,rate
    from public.services s where s.slug=service and s.published for share;
  if rate is null or rate is distinct from expected_price then raise exception 'Rate changed'; end if;
  perform pg_advisory_xact_lock(hashtext(mobile));
  if exists(select from public.appointments a where a.guest_phone=mobile and a.starts_at=slot
      and a.status in ('pending','booked','in_progress','completed')) then
    raise exception 'Duplicate visit' using errcode='23505';
  end if;
  if person is null then
    select c.id into person from public.customers c where c.phone=mobile and lower(c.name)=lower(btrim(guest))
      order by c.created_at,c.id limit 1 for share;
    if person is null then
      insert into public.customers(name,phone) values(btrim(guest),mobile) returning id into person;
    end if;
  end if;
  insert into public.appointments(booking_request_id,customer_id,guest_name,guest_phone,starts_at,ends_at,
    service_slug,service_title,treatment_minutes,room_no,staff_id,amount_paise,status,source)
    values(request_id,person,btrim(guest),mobile,slot,bls_private.visit_end(slot,out_clock),
      service,title_snapshot,duration_minutes,room,therapist,agreed_paise,'completed','admin')
    returning id into result;
  if paid_by is not null then
    insert into public.payments(appointment_id,amount_paise,method) values(result,agreed_paise,paid_by);
  end if;
  return result;
end $$;
revoke all on function bls_private.save_customer_visit(uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text) from public,anon,authenticated;
grant execute on function bls_private.save_customer_visit(uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text) to authenticated;
create function public.save_customer_visit(request_id uuid,guest text,mobile text,
  slot timestamptz,service text,duration_minutes integer,expected_price integer,customer uuid,
  therapist uuid,paid_by text,agreed_paise bigint,out_clock time,room text)
returns uuid language sql security invoker set search_path=''
begin atomic
  select bls_private.save_customer_visit($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
end;
revoke all on function public.save_customer_visit(uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text) from public,anon,authenticated;
grant execute on function public.save_customer_visit(uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text) to authenticated;
alter table public.staff validate constraint staff_job_title_choices;
alter table public.appointments validate constraint visit_room_choices;
notify pgrst,'reload schema';
