-- Carry the all-time expense total in the dashboard's one summary call.
-- The function is replaced whole, so this migration stands on its own
-- whether or not 20261224123000 has run; row level security still keeps
-- expenses behind the 'expenses' permission, as it does for today's sum.
begin;
set local lock_timeout = '5s';

create index if not exists payments_by_paid_at on public.payments(paid_at desc);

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
), collected as (
  select (p.paid_at at time zone 'Asia/Kolkata')::date as dt, sum(p.amount_paise) as paise
  from public.payments p cross join bounds b
  where p.paid_at >= b.lo - interval '312 hours' and p.paid_at < b.lo + interval '24 hours'
  group by 1
), outgoing as (
  select (e.spent_at at time zone 'Asia/Kolkata')::date as dt, sum(e.amount_paise) as paise
  from public.expenses e cross join bounds b
  where e.spent_at >= b.lo - interval '312 hours' and e.spent_at < b.lo + interval '24 hours'
  group by 1
), money as (
  select b.today - i as dt, coalesce(c.paise,0) as taken, coalesce(o.paise,0) as spent
  from bounds b cross join generate_series(0,13) as days(i)
  left join collected c on c.dt = b.today - i
  left join outgoing o on o.dt = b.today - i
), mix as (
  select m.method, coalesce(sum(p.amount_paise),0) as taken
  from unnest(array['cash','upi','card']) as m(method)
  left join public.payments p on p.method = m.method
    and p.paid_at >= (select lo - interval '696 hours' from bounds)
    and p.paid_at < (select lo + interval '24 hours' from bounds)
  group by 1
), ranked as (
  select coalesce(nullif(a.service_title,''), v.title, 'Other') as title,
    count(*) as visits,
    coalesce(sum((select sum(p.amount_paise) from public.payments p
      where p.appointment_id = a.id)),0) as taken
  from public.appointments a cross join bounds b
    left join public.services v on v.slug = a.service_slug
  where a.starts_at >= b.lo - interval '696 hours'
    and a.starts_at < b.lo + interval '24 hours'
    and a.status not in ('cancelled','no_show')
  group by 1
  order by taken desc, visits desc, title
  limit 5
)
select jsonb_build_object(
  'customers', (select count(*) from public.customers),
  'appointments', (select count(*) from public.appointments),
  'today', w.visits,
  'completed', w.completed,
  'pending', (select count(*) from public.appointments where status='pending'),
  'expenses', coalesce((select sum(amount_paise) from public.expenses
    where spent_at >= b.lo and spent_at < b.lo + interval '24 hours'),0),
  'expenses_total', coalesce((select sum(amount_paise) from public.expenses),0),
  'week', (select jsonb_agg(to_jsonb(day_row) order by day_row.dt) from week day_row),
  'money', (select jsonb_agg(to_jsonb(day_row) order by day_row.dt) from money day_row),
  'methods', (select jsonb_object_agg(method, taken) from mix),
  'services', (select coalesce(jsonb_agg(to_jsonb(item)
    order by item.taken desc, item.visits desc, item.title), '[]'::jsonb) from ranked item)
) from bounds b join week w on w.dt=b.today
$$;
revoke all on function public.today_summary() from public,anon;
grant execute on function public.today_summary() to authenticated;

commit;
notify pgrst,'reload schema';
