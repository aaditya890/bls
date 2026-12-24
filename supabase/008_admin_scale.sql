-- Apply once after 007_workspace.sql. No existing appointment or payment is rewritten.
begin;
set local lock_timeout = '4s';

-- Continuation keys use the same column order in both directions.
create index if not exists visits_by_status on public.appointments(status, created_at desc, id desc);
create index if not exists visits_by_start on public.appointments(starts_at, id)
  where status not in ('cancelled', 'no_show');
create index if not exists visits_by_customer on public.appointments(customer_id, starts_at desc, id desc);
create index if not exists completed_by_customer on public.appointments(customer_id, starts_at desc)
  where status='completed';
create index if not exists customers_recent on public.customers(created_at desc, id desc);
create index if not exists customer_match on public.customers(phone,lower(name));
create index if not exists expenses_recent on public.expenses(spent_at desc, id desc);
create index if not exists expenses_group_recent on public.expenses(group_id,spent_at desc,id desc);
create index if not exists staff_directory_order on public.staff(name,id);
create index if not exists reviews_order on public.guest_reviews(display_order,id);
create index if not exists services_order on public.services(display_order,title,slug);
create index if not exists groups_directory_order on public.expense_groups(name,id);

-- Support partial phone/name searches without a full directory scan.
create extension if not exists pg_trgm with schema extensions;
set local search_path = pg_catalog, extensions, public;
create index if not exists customer_name_search on public.customers using gin (name gin_trgm_ops);
create index if not exists customer_phone_search on public.customers using gin (phone gin_trgm_ops);
create index if not exists visit_name_search on public.appointments using gin (guest_name gin_trgm_ops);
create index if not exists visit_phone_search on public.appointments using gin (guest_phone gin_trgm_ops);

-- Bound the customer set before counting visits. Keep original RLS and use
-- exact time + ID keys even when several rows were written in the same instant.
create function public.customer_page(term text, edge_at timestamptz, edge_id uuid, backwards boolean, take_rows int)
returns table(id uuid, name text, phone text, created_at timestamptz, visits bigint, last_visit timestamptz)
language plpgsql stable security invoker set search_path='' set plan_cache_mode='force_custom_plan' as $$
begin
  return query with page as materialized (
    select c.id,c.name,c.phone,c.created_at from public.customers c
    where (term='' or c.name ilike '%'||term||'%' or c.phone ilike '%'||term||'%')
      and (edge_at is null or case when backwards
        then (c.created_at,c.id) > (edge_at,edge_id)
        else (c.created_at,c.id) < (edge_at,edge_id) end)
    order by case when backwards then c.created_at end asc,
             case when backwards then c.id end asc,
             c.created_at desc, c.id desc
    limit greatest(1,least(21,take_rows))
  )
  select p.*,summary.visits,summary.last_visit from page p
    cross join lateral (
      select count(*) as visits, max(a.starts_at) as last_visit
      from public.appointments a where a.customer_id=p.id and a.status='completed'
    ) summary
  order by case when backwards then p.created_at end asc,
           case when backwards then p.id end asc,
           p.created_at desc,p.id desc;
end $$;

-- A staff directory page and its account permissions in one call.
create function public.permission_page(skip_rows int)
returns table(id uuid,name text,email text,active boolean,login_email text,permissions text[],enabled boolean)
language sql stable security definer set search_path='' as $$
  select s.id,s.name,s.email,s.active,o.login_email,o.permissions,o.enabled
  from public.staff s left join bls_private.owners o on o.staff_id=s.id
  where (select public.active_owner())
  order by s.name,s.id limit 21 offset greatest(0,skip_rows)
$$;

-- One key per form, including retries after an uncertain network result.
-- Keep the previous booking function intact and put the key and all booking
-- changes in the same transaction. A collision rolls back the entire attempt.
alter table public.appointments add column booking_request_id uuid;
create unique index booking_request_once on public.appointments(booking_request_id)
  where booking_request_id is not null;
create function public.save_panel_booking(request_id uuid, pending_id uuid, guest text, mobile text, slot timestamptz,
    service text, duration_minutes integer, expected_price integer, customer uuid, therapist uuid, paid_by text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not public.panel_can('visits') or request_id is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(8008,hashtext(request_id::text));
  if exists(select from public.appointments a where a.booking_request_id=request_id) then
    raise exception 'Already saved';
  end if;
  result:=public.panel_book(pending_id,guest,mobile,slot,service,duration_minutes,expected_price,customer,therapist,paid_by);
  update public.appointments set booking_request_id=request_id where id=result;
  return result;
end $$;

revoke all on function public.customer_page(text,timestamptz,uuid,boolean,integer),public.permission_page(integer),
  public.save_panel_booking(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function public.customer_page(text,timestamptz,uuid,boolean,integer),public.permission_page(integer),
  public.save_panel_booking(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text)
  to authenticated;
notify pgrst,'reload schema';
commit;
