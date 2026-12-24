-- Run once after 003. Preserve existing services, bookings and payment references.
begin;

alter table public.services
  add column category text check (category in ('Body massage','Special therapies','Packages')),
  add column display_order integer not null default 100,
  add column extended_minutes integer,
  add column extended_price integer,
  add constraint service_extended_rate check (
    (extended_minutes is null and extended_price is null) or
    (extended_minutes is not null and extended_minutes > minutes
      and extended_price is not null and extended_price >= 0)
  );

-- Initial catalogue from the supplied printed menu. Future edits belong in services.
insert into public.services
  (slug,title,description,minutes,price,extended_minutes,extended_price,category,display_order,published)
values
  ('swedish-massage', 'Swedish massage', 'Long, flowing strokes with adjustable pressure. Ask for a lighter touch or more time on your shoulders.', 60, 1499, 90, 1999, 'Body massage', 1, true),
  ('deep-tissue-massage', 'Deep tissue therapy', 'Slow, focused pressure on the areas you choose with your therapist.', 60, 1599, 90, 2199, 'Body massage', 2, true),
  ('aromatherapy', 'Aromatherapy massage', 'Choose a scent you enjoy for a gentle, unhurried massage. Tell us about fragrance sensitivities before booking.', 60, 1599, 90, 2199, 'Body massage', 3, true),
  ('relaxation-massage', 'Relaxation massage', 'A gentle massage with light pressure and a slow, even rhythm.', 60, 1399, 90, 1899, 'Body massage', 4, true),
  ('ayurvedic-massage', 'Ayurvedic massage', 'An oil massage inspired by traditional Ayurvedic techniques. Ask which oils are available.', 60, 1499, 90, 1999, 'Body massage', 5, true),
  ('potli-massage', 'Potli massage', 'Your therapist presses warm cloth bundles filled with herbs along your muscles, pausing where you prefer more warmth.', 60, 1699, 90, 2399, 'Body massage', 6, true),
  ('balinese-massage', 'Balinese massage', 'A combination of flowing massage strokes and gentle stretches.', 60, 1699, 90, 2399, 'Body massage', 7, true),
  ('thai-massage', 'Thai massage', 'Guided stretches alternate with rhythmic pressure. Let your therapist know how far you feel comfortable stretching.', 60, 1699, 90, 2399, 'Body massage', 8, true),
  ('hot-stone-therapy', 'Hot stone therapy', 'Smooth, warmed stones bring gentle heat to a slow massage. Tell your therapist what temperature feels comfortable.', 90, 2499, null, null, 'Special therapies', 9, true),
  ('chocolate-massage', 'Chocolate massage', 'A cocoa-scented massage with slow, sweeping strokes. Ask about the ingredients if you have any sensitivities.', 90, 2499, null, null, 'Special therapies', 10, true),
  ('couple-massage', 'Couple massage', 'Enjoy a massage together, each with your own pressure preferences.', 60, 2999, null, null, 'Special therapies', 11, true),
  ('four-hand-massage', 'Four hand massage', 'Two therapists work together in a coordinated rhythm throughout your massage.', 60, 2999, null, null, 'Special therapies', 12, true),
  ('body-polishing', 'Body polishing', 'A full-body exfoliating treatment with a gentle polishing motion.', 60, 1999, null, null, 'Special therapies', 13, true),
  ('detox-therapy', 'Detox therapy', 'Ask the team about the steps and products included in this 90-minute session.', 90, 2499, null, null, 'Special therapies', 14, true),
  ('bliss-relax-package', 'Bliss Relax Package', 'Massage + Steam', 90, 2199, null, null, 'Packages', 15, true),
  ('bliss-rejuvenate-package', 'Bliss Rejuvenate Package', 'Massage + Scrub + Steam', 120, 2999, null, null, 'Packages', 16, true),
  ('bliss-ultimate-package', 'Bliss Ultimate Package', 'Massage + Scrub + Steam + Facial', 150, 3999, null, null, 'Packages', 17, true)
on conflict (slug) do nothing;

-- Pending requests may reference a service. Duration and price still require confirmation.
alter table public.appointments
  drop constraint appointment_details,
  add constraint appointment_details check (
    (status in ('pending','cancelled') and source = 'website'
      and guest_name is not null and guest_phone is not null
      and customer_id is null and staff_id is null
      and ends_at is null and amount_paise is null)
    or (status <> 'pending' and customer_id is not null
      and service_slug is not null and ends_at is not null and amount_paise is not null)
  );

create or replace function public.request_appointment(guest text, mobile text, slot timestamptz, requested_service text)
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
  if requested_service is not null then
    perform 1 from public.services where slug=requested_service and published for share;
    if not found then raise exception 'Invalid service'; end if;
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
  insert into public.appointments(guest_name,guest_phone,starts_at,source,status,service_slug)
    values(btrim(guest),mobile,slot,'website','pending',requested_service);
end $$;
revoke all on function public.request_appointment(text,text,timestamptz,text) from public, anon, authenticated;
grant execute on function public.request_appointment(text,text,timestamptz,text) to anon;

-- Preserve the original three-argument endpoint for existing callers.
create or replace function public.request_appointment(guest text, mobile text, slot timestamptz)
returns void language sql security invoker set search_path = '' as $$
  select public.request_appointment(guest,mobile,slot,null::text);
$$;
revoke all on function public.request_appointment(text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.request_appointment(text,text,timestamptz) to anon;
notify pgrst, 'reload schema';
commit;
