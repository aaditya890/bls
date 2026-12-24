-- Keep dashboard totals and the seven Raipur dates in one permission-scoped read.
-- Total appointments includes the full history. Daily visits follow the Today filter.
set local lock_timeout = '5s';
create or replace function public.today_summary()
returns jsonb language sql stable security invoker set search_path='' as $$
with bounds as (
  select (now() at time zone 'Asia/Kolkata')::date as today,
    date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' as lo
), daily as (
  select (a.starts_at at time zone 'Asia/Kolkata')::date as dt,
    count(*) as visits, count(*) filter (where a.status='completed') as completed
  from public.appointments a cross join bounds b
  where a.starts_at >= b.lo - interval '144 hours'
    and a.starts_at < b.lo + interval '24 hours'
    and a.status not in ('cancelled','no_show')
  group by 1
), week as (
  select b.today - i as dt, coalesce(d.visits,0) as visits, coalesce(d.completed,0) as completed
  from bounds b cross join generate_series(0,6) as days(i)
  left join daily d on d.dt = b.today - i
)
select jsonb_build_object(
  'customers', (select count(*) from public.customers),
  'appointments', (select count(*) from public.appointments),
  'today', w.visits,
  'completed', w.completed,
  'pending', (select count(*) from public.appointments where status='pending'),
  'expenses', coalesce((select sum(amount_paise) from public.expenses
    where spent_at >= b.lo and spent_at < b.lo + interval '24 hours'),0),
  'week', (select jsonb_agg(to_jsonb(day_row) order by day_row.dt) from week day_row)
) from bounds b join week w on w.dt=b.today
$$;
revoke all on function public.today_summary() from public,anon;
grant execute on function public.today_summary() to authenticated;
notify pgrst,'reload schema';
