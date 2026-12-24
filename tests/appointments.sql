-- Runs only in the disposable database created by session.sh.
\i supabase/002_crm.sql
insert into public.services values ('legacy','Original treatment','Original',60,1499,true);
with customer as (
  insert into public.customers(name,phone) values('Existing guest','9000000001') returning id
), booking as (
  insert into public.appointments(customer_id,service_slug,starts_at,ends_at,amount_paise)
    select id,'legacy', now(), now()+interval '1 hour',149900 from customer returning id
)
insert into public.payments(appointment_id,amount_paise,method)
  select id,149900,'cash' from booking;

\i supabase/003_appointments.sql
\i supabase/004_service_preferences.sql
insert into public.services(slug,title,description,minutes,price,published)
  values ('hidden', 'Hidden service', 'Hidden', 60, 1599, false);
do $$ begin
  assert exists(select from public.payments p join public.appointments a on p.appointment_id=a.id
    where a.source='admin' and a.status='booked' and a.service_slug='legacy' and p.amount_paise=a.amount_paise);
  assert not has_table_privilege('anon','public.appointments','select,insert,update,delete');
  assert not has_function_privilege('anon','public.book_appointment(uuid,text,text,timestamptz,jsonb,integer,integer)','execute');
end $$;

set role anon;
do $$
declare
  requested timestamptz := (current_date+2 + time '14:00') at time zone 'Asia/Kolkata';
begin
  perform public.request_appointment('Test Guest','9000000000',requested,'potli-massage');
  perform public.request_appointment('Test Guest','9000000000',requested);
  begin
    perform public.request_appointment('Test Guest','9000000000',requested+interval '2 hours','hidden');
    assert false, 'Unpublished service accepted';
  exception when raise_exception then assert sqlerrm='Invalid service'; end;
  begin
    perform public.request_appointment('Test Guest','9000000000',requested+interval '8 hours');
    assert false, 'Closed slot accepted';
  exception when raise_exception then assert sqlerrm='Invalid time'; end;
  begin
    perform public.request_appointment('Test Guest','1234',requested);
    assert false, 'Invalid phone accepted';
  exception when raise_exception then assert sqlerrm='Invalid contact'; end;
end $$;
reset role;
set role authenticated;
set test.aal='aal1';
do $$ begin
  assert not exists(select from public.appointments);
  begin
    perform public.book_appointment(null,null,null,null,null,null,null);
    assert false, 'Booking without MFA succeeded';
  exception when insufficient_privilege then null; end;
end $$;
set test.aal='aal2';
do $$
declare
  request_id uuid;
  requested timestamptz;
  direct_id uuid;
  treatment jsonb := '{"slug":"swedish-massage","title":"Swedish massage","description":"Massage","minutes":60,"price":1499}';
begin
  assert (select count(*)=2 from public.appointments);
  assert (select count(*)=1 from public.customers);
  select id,starts_at into strict request_id, requested from public.appointments
    where status='pending' and source='website' and customer_id is null and service_slug='potli-massage';
  assert public.book_appointment(request_id,null,null,requested,treatment,90,1999)=request_id;
  assert exists(select from public.appointments a join public.customers c on a.customer_id=c.id
    where a.id=request_id and a.source='website' and a.status='booked' and a.amount_paise=199900
    and a.ends_at=requested+interval '90 minutes' and a.service_slug='swedish-massage'
    and c.name='Test Guest' and c.phone='9000000000');
  begin
    perform public.book_appointment(request_id,null,null,requested,treatment,90,1999);
    assert false, 'Request confirmed twice';
  exception when raise_exception then assert sqlerrm='Not pending'; end;
  begin
    perform public.book_appointment(null,'Test Guest','9000000000',requested,treatment,60,1499);
    assert false, 'Duplicate booking created';
  exception when unique_violation then null; end;
  direct_id := public.book_appointment(null,'Test Guest','9000000000',requested+interval '1 day',treatment,60,1499);
  assert exists(select from public.appointments where id=direct_id and source='admin'
    and status='booked' and amount_paise=149900 and ends_at-starts_at=interval '1 hour'
    and customer_id=(select customer_id from public.appointments where id=request_id));
  assert (select count(*)=3 from public.appointments);
  assert (select count(*)=2 from public.customers);
  assert exists(select from public.services where slug='swedish-massage' and published and extended_price=1999);
end $$;
reset role;
set role anon;
do $$
declare
  requested timestamptz := (current_date+2 + time '14:00') at time zone 'Asia/Kolkata';
begin
  perform public.request_appointment('Test Guest','9000000000',requested+interval '1 hour');
  perform public.request_appointment('Test Guest','9000000000',requested+interval '2 hours');
  begin
    perform public.request_appointment('Test Guest','9000000000',requested+interval '3 hours');
    assert false, 'Rate limit missed';
  exception when raise_exception then assert sqlerrm='Request limit reached'; end;
end $$;
reset role;
