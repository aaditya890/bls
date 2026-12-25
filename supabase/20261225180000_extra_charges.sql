-- What a guest pays on top of the treatment, kept against the visit it was
-- taken on. One row is one charge: all cash, all UPI, or part of each.
--
-- Only the owner's own login reads or writes these rows. A staff login gets
-- none of them, whatever its permissions, because row level security asks for
-- the owner and not for an area.
--
-- It is income like any payment, so the dashboard's money, payment mix and top
-- services count it. today_summary() runs as the caller, so the owner's totals
-- carry the extra charges and a staff login's totals are the payments alone.
begin;
set local lock_timeout = '5s';

create table public.extra_charges (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id),
  cash_paise bigint not null default 0 check (cash_paise >= 0),
  upi_paise bigint not null default 0 check (upi_paise >= 0),
  amount_paise bigint generated always as (cash_paise + upi_paise) stored,
  charged_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint extra_charge_amount check (cash_paise + upi_paise between 1 and 99999999999)
);
create index extra_charges_by_visit on public.extra_charges(appointment_id);
create index extra_charges_by_date on public.extra_charges(charged_at desc);

alter table public.extra_charges enable row level security;
revoke all on public.extra_charges from public,anon,authenticated;
grant select,delete,insert(id,appointment_id,cash_paise,upi_paise),
  update(cash_paise,upi_paise) on public.extra_charges to authenticated;
create policy owner_access on public.extra_charges for all to authenticated
  using ((select public.active_owner())) with check ((select public.active_owner()));

-- A charge belongs to the day of its visit, so one written down the next
-- morning still lands on the right day. Money taken ahead of a visit that has
-- not come yet counts on the day it was taken.
create function bls_private.extra_charge_date() returns trigger
language plpgsql set search_path='' as $$
begin
  select least(a.starts_at,now()) into new.charged_at
    from public.appointments a where a.id=new.appointment_id;
  if not found then raise foreign_key_violation; end if;
  return new;
end $$;
revoke all on function bls_private.extra_charge_date() from public,anon,authenticated;
create trigger extra_charge_date before insert on public.extra_charges
  for each row execute function bls_private.extra_charge_date();

-- The owner's own view of them: the last `days` days up to today, or every
-- charge when it is null, with the entries twenty at a time. Null for anyone
-- who is not the owner.
create function public.extra_charge_summary(days integer, skip_rows integer default 0)
returns jsonb language sql stable security invoker set search_path='' as $$
with bounds as (
  select (now() at time zone 'Asia/Kolkata')::date as today,
    date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' as lo
), picked as (
  select c.id, c.appointment_id, c.cash_paise, c.upi_paise, c.amount_paise, c.charged_at,
    c.created_at, (c.charged_at at time zone 'Asia/Kolkata')::date as dt
  from public.extra_charges c cross join bounds b
  where days is null or c.charged_at >= b.lo - (days-1) * interval '24 hours'
), daily as (
  select b.today - i as dt, coalesce(sum(p.amount_paise),0) as paise
  from bounds b
    cross join generate_series(0, case when days between 1 and 366 then days end - 1) as steps(i)
    left join picked p on p.dt = b.today - i
  group by 1
), listed as (
  select p.id, p.cash_paise as cash, p.upi_paise as upi, p.charged_at as at, a.code,
    coalesce(a.guest_name, u.name) as name,
    coalesce(nullif(a.service_title,''), v.title) as service,
    row_number() over (order by p.charged_at desc, p.created_at desc, p.id) as place
  from picked p join public.appointments a on a.id = p.appointment_id
    left join public.customers u on u.id = a.customer_id
    left join public.services v on v.slug = a.service_slug
  order by place
  offset greatest(coalesce(skip_rows,0),0) limit 20
)
select case when public.active_owner() then jsonb_build_object(
  'since', coalesce((select min(d.dt) from daily d), min(p.dt)),
  'until', (select b.today from bounds b),
  'cash', coalesce(sum(p.cash_paise),0),
  'upi', coalesce(sum(p.upi_paise),0),
  'charges', count(*),
  'visits', count(distinct p.appointment_id),
  'daily', (select coalesce(jsonb_agg(to_jsonb(d) order by d.dt),'[]'::jsonb) from daily d),
  'rows', (select coalesce(jsonb_agg(to_jsonb(l)-'place' order by l.place),'[]'::jsonb) from listed l)
) end from picked p
$$;
revoke all on function public.extra_charge_summary(integer,integer) from public,anon,authenticated;
grant execute on function public.extra_charge_summary(integer,integer) to authenticated;

-- The dashboard's one summary call, replaced whole as before. Only the three
-- places that add up what was collected change.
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
  select t.dt, sum(t.paise) as paise from (
    select (p.paid_at at time zone 'Asia/Kolkata')::date as dt, p.amount_paise as paise
    from public.payments p cross join bounds b
    where p.paid_at >= b.lo - interval '312 hours' and p.paid_at < b.lo + interval '24 hours'
    union all
    select (c.charged_at at time zone 'Asia/Kolkata')::date, c.amount_paise
    from public.extra_charges c cross join bounds b
    where c.charged_at >= b.lo - interval '312 hours' and c.charged_at < b.lo + interval '24 hours'
  ) t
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
), received as (
  select p.method, p.amount_paise as paise
  from public.payments p cross join bounds b
  where p.paid_at >= b.lo - interval '696 hours' and p.paid_at < b.lo + interval '24 hours'
  union all
  select m.method, m.paise
  from public.extra_charges c cross join bounds b
    cross join lateral (values ('cash',c.cash_paise),('upi',c.upi_paise)) as m(method,paise)
  where c.charged_at >= b.lo - interval '696 hours' and c.charged_at < b.lo + interval '24 hours'
), mix as (
  select m.method, coalesce(sum(r.paise),0) as taken
  from unnest(array['cash','upi','card']) as m(method)
  left join received r on r.method = m.method
  group by 1
), ranked as (
  select coalesce(nullif(a.service_title,''), v.title, 'Other') as title,
    count(*) as visits,
    coalesce(sum(coalesce((select sum(p.amount_paise) from public.payments p
        where p.appointment_id = a.id),0)
      + coalesce((select sum(c.amount_paise) from public.extra_charges c
        where c.appointment_id = a.id),0)),0) as taken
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

-- Stop before committing if the table or its summary is open to the website.
do $check$
begin
  if has_table_privilege('anon','public.extra_charges','SELECT')
    or has_table_privilege('authenticated','public.extra_charges','TRUNCATE')
    or has_column_privilege('authenticated','public.extra_charges','charged_at','UPDATE')
    or has_function_privilege('anon','public.extra_charge_summary(integer,integer)','EXECUTE')
    or not (select relrowsecurity from pg_class where oid='public.extra_charges'::regclass)
    then raise exception 'Unexpected extra charge permissions'; end if;
end $check$;

commit;
notify pgrst,'reload schema';
