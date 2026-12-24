-- Apply once after 002_crm.sql. Existing appointments and payments keep their IDs.
begin;

alter table public.appointments
  add column source text not null default 'admin' check (source in ('website','admin')),
  add column created_at timestamptz not null default now(),
  add column guest_name text check (char_length(btrim(guest_name)) between 2 and 80),
  add column guest_phone text check (guest_phone ~ '^[6-9][0-9]{9}$'),
  drop constraint appointments_status_check,
  alter column customer_id drop not null,
  alter column service_slug drop not null,
  alter column ends_at drop not null,
  alter column amount_paise drop not null,
  add constraint appointments_status_check check (
    status in ('pending','booked','in_progress','completed','cancelled','no_show')
  ),
  add constraint appointment_details check (
    (status in ('pending','cancelled') and source = 'website'
      and guest_name is not null and guest_phone is not null
      and customer_id is null and service_slug is null and staff_id is null
      and ends_at is null and amount_paise is null)
    or (status <> 'pending' and customer_id is not null
      and service_slug is not null and ends_at is not null and amount_paise is not null)
  );

create index appointments_recent on public.appointments(created_at desc, id desc);
create index appointments_by_contact on public.appointments(guest_phone,created_at);
create unique index appointments_active_slot on public.appointments(guest_phone,starts_at)
  where guest_phone is not null and status in ('pending','booked','in_progress');

alter table public.appointments enable row level security;
revoke all on public.appointments from public, anon;

-- Public input is limited to four fields. No customer or service is created here.
create or replace function public.request_appointment(guest text, mobile text, slot timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare
  local_slot timestamp := slot at time zone 'Asia/Kolkata';
begin
  if slot is null or not isfinite(slot) or slot <= now()
    or local_slot::time < time '11:00' or local_slot::time >= time '22:00'
    or date_trunc('minute',slot) <> slot then
    raise exception 'Invalid time';
  end if;
  if guest is null or char_length(btrim(guest)) not between 2 and 80
    or mobile is null or mobile !~ '^[6-9][0-9]{9}$' then
    raise exception 'Invalid contact';
  end if;
  perform pg_advisory_xact_lock(hashtext(mobile));
  if exists (select 1 from public.appointments where guest_phone=mobile
    and starts_at=slot and status in ('pending','booked','in_progress')) then
    return;
  end if;
  if (select count(*) from public.appointments where guest_phone=mobile
      and source='website' and created_at > now()-interval '1 hour') >= 3 then
    raise exception 'Request limit reached';
  end if;
  insert into public.appointments(guest_name,guest_phone,starts_at,source,status)
    values(btrim(guest),mobile,slot,'website','pending');
end $$;
revoke all on function public.request_appointment(text,text,timestamptz) from public, anon, authenticated;
grant execute on function public.request_appointment(text,text,timestamptz) to anon;

-- An MFA-verified owner can enter a direct booking or confirm a pending row.
-- Invoker rights keep all existing owner policies in force.
create function public.book_appointment(
  pending_id uuid, guest text, mobile text, slot timestamptz,
  treatment jsonb, duration_minutes integer, price_rupees integer
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  person uuid;
  result uuid;
  service text := treatment->>'slug';
  finish timestamptz := slot + make_interval(mins => duration_minutes);
begin
  if public.active_owner() is not true then
    raise insufficient_privilege;
  end if;
  if pending_id is not null then
    select a.guest_name, a.guest_phone into guest, mobile
    from public.appointments a where a.id=pending_id and a.status='pending' for update;
    if not found then raise exception 'Not pending'; end if;
  end if;
  if slot is null or not isfinite(slot) or slot <= now()
    or (slot at time zone 'Asia/Kolkata')::time < time '11:00'
    or (slot at time zone 'Asia/Kolkata')::time >= time '22:00'
    or date_trunc('minute',slot) <> slot then raise exception 'Invalid time'; end if;
  if guest is null or char_length(btrim(guest)) not between 2 and 80
    or mobile is null or mobile !~ '^[6-9][0-9]{9}$'
    or duration_minutes is null or duration_minutes <= 0 or price_rupees is null
    or price_rupees < 0 then raise exception 'Invalid booking'; end if;

  perform pg_advisory_xact_lock(hashtext(mobile));
  -- The website can use the printed catalogue. Add a missing FK target privately.
  insert into public.services(slug,title,description,minutes,price,published)
    values(service,treatment->>'title',treatment->>'description',
      (treatment->>'minutes')::integer,(treatment->>'price')::integer,false)
    on conflict (slug) do nothing;
  select c.id into person from public.customers c
    where c.phone=mobile and lower(c.name)=lower(btrim(guest))
    order by c.created_at, c.id limit 1;
  if person is null then
    insert into public.customers(name,phone) values(btrim(guest),mobile) returning id into person;
  end if;
  if pending_id is null then
    insert into public.appointments(customer_id,guest_name,guest_phone,starts_at,
      ends_at,service_slug,amount_paise,status,source)
    values(person,btrim(guest),mobile,slot,finish,service,price_rupees::bigint*100,'booked','admin')
    returning id into result;
  else
    update public.appointments set customer_id=person,starts_at=slot,ends_at=finish,
      service_slug=service,amount_paise=price_rupees::bigint*100,status='booked'
      where id=pending_id and status='pending' returning id into result;
  end if;
  return result;
end $$;
revoke all on function public.book_appointment(uuid,text,text,timestamptz,jsonb,integer,integer)
  from public, anon, authenticated;
grant execute on function public.book_appointment(uuid,text,text,timestamptz,jsonb,integer,integer)
  to authenticated;

notify pgrst, 'reload schema';
commit;
