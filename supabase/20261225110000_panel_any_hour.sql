-- The counter decides when a guest is seen, not the panel. An admin writing a
-- visit is recording something that happened or is about to, so the opening
-- hours have no say over it: a guest who walks in at ten gets written at ten.
--
-- The website keeps its advertised hours. public.request_appointment holds
-- that cutoff of its own and is untouched here.
--
-- The name stays so every caller keeps working. The checks around it stand:
-- a booking must still be in the future, a recorded visit in the past, and
-- every start still has to be a real minute.
begin;
set local lock_timeout = '5s';

create or replace function bls_private.panel_start_allowed(slot timestamptz)
returns boolean language sql stable strict set search_path='' as $$
  select true
$$;

-- Fail the transaction if the morning is refused again, and keep the public
-- cutoff honest: the website still turns away a late request.
do $check$
begin
  if exists (
    select from unnest(array['00:00','08:30','10:48','10:59','11:00','23:59']) t
    where not bls_private.panel_start_allowed(('2099-01-01 '||t||':00+05:30')::timestamptz)
  ) then raise exception 'Panel hours still limited'; end if;
  begin
    perform public.request_appointment('Hours check','9000000000','2099-01-01 22:00:00+05:30'::timestamptz,null::text);
    raise exception 'Public cutoff missing';
  exception when raise_exception then
    if sqlerrm <> 'Invalid time' then raise; end if;
  end;
end $check$;

commit;
notify pgrst,'reload schema';
