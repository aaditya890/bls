-- After 009_panel_hours.sql. Keep existing foreign keys restrictive.
begin;
set local lock_timeout = '4s';

-- A nullable token avoids rewriting old visits. Any subsequent write, even a
-- reschedule by another operator, invalidates open edit and delete dialogs.
alter table public.appointments add column revision uuid;
create function bls_private.visit_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end $$;
revoke all on function bls_private.visit_revision() from public,anon,authenticated;
create trigger visit_revision before insert or update on public.appointments
  for each row execute function bls_private.visit_revision();

create function public.edit_panel_customer(person uuid, old_name text, old_phone text, guest text, mobile text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not public.panel_can('visits') then raise insufficient_privilege; end if;
  if guest is null or length(btrim(guest)) not between 2 and 80
    or mobile is null or mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Invalid contact'; end if;
  perform pg_advisory_xact_lock(hashtext(mobile));
  perform 1 from public.customers where id=person and name=old_name and phone=old_phone for update;
  if not found then raise exception 'Record changed'; end if;
  if exists(select from public.customers where phone=mobile and lower(name)=lower(btrim(guest)) and id<>person)
    then raise exception 'Customer exists'; end if;
  update public.customers set name=btrim(guest),phone=mobile where id=person;
  -- Keep appointment searches and revisit details consistent. Unlinked web
  -- requests for a shared phone number must never be changed here.
  update public.appointments set guest_name=btrim(guest),guest_phone=mobile
    where customer_id=person;
  return true;
end $$;

create function public.edit_panel_visit(visit uuid, expected_revision uuid, guest text, mobile text,
  slot timestamptz, treatment text, duration_minutes integer, expected_price integer, therapist uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  a public.appointments%rowtype;
  s public.services%rowtype;
  rate integer;
  duration interval;
begin
  if not public.panel_can('visits') then raise insufficient_privilege; end if;
  select * into a from public.appointments where id=visit for update;
  if not found or a.revision is distinct from expected_revision then raise exception 'Visit changed'; end if;
  duration := a.ends_at - a.starts_at;
  if slot is not null and slot <> a.starts_at then
    if a.status not in ('pending','booked') or not isfinite(slot) or slot<=now()
      or not bls_private.panel_start_allowed(slot) or date_trunc('minute',slot)<>slot
      then raise exception 'Invalid time'; end if;
    a.starts_at := slot;
  end if;
  if a.customer_id is null then
    if guest is null or length(btrim(guest)) not between 2 and 80
      or mobile is null or mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Invalid contact'; end if;
    a.guest_name := btrim(guest);
    a.guest_phone := mobile;
    if treatment is not null and treatment<>'' and not exists (
      select from public.services where slug=treatment and published for share
    ) then raise exception 'Rate changed'; end if;
    if treatment is not null then a.service_slug:=nullif(treatment,''); end if;
  else
    if therapist is distinct from a.staff_id and therapist is not null then
      perform 1 from public.staff where id=therapist and active for share;
      if not found then raise exception 'Inactive staff'; end if;
    end if;
    a.staff_id := therapist;
    -- Null means keep the original price and duration, even for a retired service.
    if treatment is not null then
      select * into s from public.services where slug=treatment and published for share;
      rate := case when duration_minutes=s.minutes then s.price
                   when duration_minutes=s.extended_minutes then s.extended_price end;
      if rate is null or rate is distinct from expected_price then raise exception 'Rate changed'; end if;
      if (select coalesce(sum(amount_paise),0) from public.payments where appointment_id=visit) > rate::bigint*100
        then raise exception 'Payment exceeds rate'; end if;
      a.service_slug := s.slug;
      a.service_title := s.title;
      duration := make_interval(mins=>duration_minutes);
      a.amount_paise := rate::bigint*100;
    end if;
  end if;
  update public.appointments set guest_name=a.guest_name,guest_phone=a.guest_phone,
    starts_at=a.starts_at,ends_at=a.starts_at+duration,staff_id=a.staff_id,
    service_slug=a.service_slug,service_title=a.service_title,amount_paise=a.amount_paise
    where id=visit;
  return true;
end $$;

-- Existing module permissions apply to edits. Deletes and payment corrections
-- are restricted to the signed-in admin, with no table DELETE grants.
grant update(name) on public.expense_groups to authenticated;
create policy expense_edit on public.expenses for update to authenticated
  using ((select public.panel_can('expenses')))
  with check ((select public.panel_can('expenses')) and group_id is not null);

create function public.correct_panel_payment(payment uuid, visit uuid, old_method text, new_method text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not public.active_owner() then raise insufficient_privilege; end if;
  perform 1 from public.appointments where id=visit for update;
  if not found then raise exception 'Visit changed'; end if;
  if new_method is null then
    delete from public.payments where id=payment and appointment_id=visit and method=old_method;
  else
    update public.payments set method=new_method where id=payment and appointment_id=visit and method=old_method;
  end if;
  if not found then raise exception 'Record changed'; end if;
  return true;
end $$;

create function public.delete_panel_record(kind text, record_key text, expected text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not public.active_owner() then raise insufficient_privilege; end if;
  case kind
    when 'visit' then
      delete from public.appointments where id=record_key::uuid and revision is not distinct from nullif(expected,'')::uuid;
    when 'customer' then
      delete from public.customers where id=record_key::uuid and name||'/'||phone=expected;
    when 'service' then
      delete from public.services where slug=record_key and title=expected;
    when 'staff' then
      delete from public.staff where id=record_key::uuid and name=expected;
    when 'group' then
      delete from public.expense_groups where id=record_key::uuid and name=expected;
    when 'expense' then
      delete from public.expenses where id=record_key::uuid and label||'/'||amount_paise=expected;
    when 'review' then
      delete from public.guest_reviews where id=record_key::uuid and text=expected;
    when 'announcement' then
      update public.site_settings set announcement=null,enabled=false where id and announcement=expected;
    else raise exception 'Unknown record';
  end case;
  if not found then raise exception 'Record changed'; end if;
  return true;
end $$;

revoke all on function public.delete_panel_record(text,text,text),
  public.correct_panel_payment(uuid,uuid,text,text),public.edit_panel_customer(uuid,text,text,text,text),
  public.edit_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid)
  from public,anon,authenticated;
grant execute on function public.delete_panel_record(text,text,text),
  public.correct_panel_payment(uuid,uuid,text,text),public.edit_panel_customer(uuid,text,text,text,text),
  public.edit_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid)
  to authenticated;

-- Retain past missed visits. New cancellations use one action.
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
      or (operation='completed' and a.status in ('booked','in_progress')) then
    update public.appointments set status=operation where id=visit;
  else raise exception 'Visit changed';
  end if;
  return true;
end $$;

-- Catch accidental public grants or missing authorization before committing.
do $check$
begin
  if has_table_privilege('authenticated','public.appointments','DELETE')
    or has_function_privilege('anon','public.delete_panel_record(text,text,text)','EXECUTE')
    or has_function_privilege('anon','public.correct_panel_payment(uuid,uuid,text,text)','EXECUTE')
    or has_function_privilege('anon','public.edit_panel_customer(uuid,text,text,text,text)','EXECUTE')
    or has_function_privilege('anon','public.edit_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid)','EXECUTE')
    or not has_column_privilege('authenticated','public.expense_groups','name','UPDATE')
    then raise exception 'Unexpected panel permissions'; end if;
  if auth.uid() is null then
    begin
      perform public.delete_panel_record('visit',null,null);
      raise exception 'Missing admin check';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.edit_panel_visit(null,null,null,null,null,null,null,null,null);
      raise exception 'Missing visit permission check';
    exception when insufficient_privilege then null;
    end;
  end if;
end $check$;
notify pgrst,'reload schema';
commit;
