-- Count the money of a visit written down late on the day of the visit.
--
-- The admin fills in yesterday's visits today. Their payments carry the moment
-- they were typed in, so the dashboard showed yesterday's takings as today's.
-- A payment entered on the same day as such a visit now counts on the visit's
-- own day. Money taken ahead of a visit, or collected on a later day for one
-- that was written down in time, still counts on the day it was taken.
--
-- No payment is changed. Only today_summary() reads them differently, so
-- visits that are already in follow the same rule, and so does a visit whose
-- date is corrected later.
--
-- The function is rebuilt from the one that is live, as in
-- 20261225130000_panel_any_minute.sql. A body that does not match stops the
-- migration.
begin;
set local lock_timeout = '5s';

do $rebuild$
declare
  def text := pg_get_functiondef('public.today_summary()'::regprocedure);
  first_cte constant text := '), daily as (';
  source constant text := 'from public.payments p cross join bounds b';
  settled constant text := $cte$), settled as (
  select p.method, p.amount_paise,
    case when (a.starts_at at time zone 'Asia/Kolkata')::date < (p.paid_at at time zone 'Asia/Kolkata')::date
        and (a.created_at at time zone 'Asia/Kolkata')::date = (p.paid_at at time zone 'Asia/Kolkata')::date
      then a.starts_at else p.paid_at end as paid_at
  from public.payments p join public.appointments a on a.id = p.appointment_id
    cross join bounds b
  -- A payment only ever moves to an earlier day, so the oldest day shown is
  -- still the oldest that has to be read.
  where p.paid_at >= b.lo - interval '696 hours'
), daily as ($cte$;
begin
  if (length(def)-length(replace(def,first_cte,'')))/length(first_cte) <> 1
    or (length(def)-length(replace(def,source,'')))/length(source) <> 2
    then raise exception 'Unexpected today_summary'; end if;
  def := replace(def,source,'from settled p cross join bounds b');
  execute replace(def,first_cte,settled);
end $rebuild$;

do $check$
begin
  if has_function_privilege('anon','public.today_summary()','EXECUTE')
    or not has_function_privilege('authenticated','public.today_summary()','EXECUTE')
    or (select prosecdef from pg_proc where oid='public.today_summary()'::regprocedure)
    then raise exception 'Unexpected dashboard permissions'; end if;
end $check$;

commit;
notify pgrst,'reload schema';
