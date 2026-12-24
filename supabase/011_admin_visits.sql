-- Apply after 010_panel_records.sql. Keep UUID relationships and website RPCs intact.
begin;
set local lock_timeout = '5s';

alter table public.customers add column code bigint generated always as identity (start with 1000) unique;
alter table public.appointments
  add column code bigint generated always as identity unique,
  add column room_no text check (length(room_no) between 1 and 32),
  add column therapist_name text check (length(therapist_name) between 1 and 80),
  add column treatment_minutes integer check (treatment_minutes > 0);
-- Store the booked menu duration independently of the actual in/out times.
update public.appointments set treatment_minutes=greatest(1,round(extract(epoch from (ends_at-starts_at))/60)::integer)
  where ends_at is not null;

alter table public.expense_groups add column code bigint generated always as identity unique;
create table public.expense_names (
  id uuid primary key default gen_random_uuid(),
  code bigint generated always as identity unique,
  group_id uuid not null references public.expense_groups(id),
  name text not null check (length(btrim(name)) between 1 and 160),
  unique(id,group_id)
);
create unique index expense_name_per_group on public.expense_names(group_id,lower(btrim(name)));
create index expense_name_order on public.expense_names(name,id);
alter table public.expense_names enable row level security;
revoke all on public.expense_names from public,anon,authenticated;
grant select,insert(id,group_id,name),update(group_id,name) on public.expense_names to authenticated;
create policy expense_name_access on public.expense_names for all to authenticated
  using ((select public.panel_can('expenses'))) with check ((select public.panel_can('expenses')));

alter table public.expenses
  add column code bigint generated always as identity unique,
  add column remark text check (length(remark)<=300),
  add column expense_name_id uuid,
  add constraint expense_category foreign key (expense_name_id,group_id)
    references public.expense_names(id,group_id) on update cascade;
create index expenses_by_name on public.expenses(expense_name_id,group_id);

-- Preserve old labels, including legacy entries without a group.
insert into public.expense_names(group_id,name)
select group_id,min(btrim(label)) from public.expenses
 where group_id is not null and length(btrim(label)) between 1 and 160
 group by group_id,lower(btrim(label)) order by min(spent_at),group_id,min(btrim(label));
update public.expenses e set expense_name_id=n.id from public.expense_names n
 where n.group_id=e.group_id and lower(n.name)=lower(btrim(e.label));

-- Never trust a posted label or group. Read both from the selected expense name.
create function bls_private.expense_details() returns trigger language plpgsql set search_path='' as $$
begin
  if new.expense_name_id is not null then
    select n.name,n.group_id into new.label,new.group_id from public.expense_names n
      where n.id=new.expense_name_id for share;
    if not found then raise foreign_key_violation; end if;
  elsif tg_op='UPDATE' and old.expense_name_id is not null then
    raise foreign_key_violation;
  end if;
  return new;
end $$;
revoke all on function bls_private.expense_details() from public,anon,authenticated;
create trigger expense_details before insert or update of expense_name_id,label on public.expenses
  for each row execute function bls_private.expense_details();

create function public.panel_customers(term text, edge_at timestamptz, edge_id uuid, backwards boolean, take_rows int)
returns table(id uuid, name text, phone text, created_at timestamptz, code bigint, visits bigint, last_visit timestamptz)
language plpgsql stable security invoker set search_path='' set plan_cache_mode='force_custom_plan' as $$
begin
  return query with page as materialized (
    select c.id,c.name,c.phone,c.created_at,c.code from public.customers c
    where (c.code=case when term ~ '^[0-9]{1,15}$' then term::bigint end or term='' or c.name ilike '%'||term||'%' or c.phone ilike '%'||term||'%')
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


-- Interpret an earlier clock time as an exit after midnight in Raipur.
create function bls_private.visit_end(started timestamptz, out_clock time)
returns timestamptz language plpgsql immutable set search_path='' as $$
declare
  elapsed interval := out_clock - (started at time zone 'Asia/Kolkata')::time;
begin
  if out_clock is null then return started+interval '45 minutes'; end if;
  if elapsed<interval '0' then elapsed:=elapsed+interval '1 day'; end if;
  if elapsed<=interval '0' or elapsed>=interval '1 day' or extract(second from out_clock)<>0
    then raise exception 'Invalid out time'; end if;
  return started+elapsed;
end $$;
revoke all on function bls_private.visit_end(timestamptz,time) from public,anon,authenticated;

-- The existing booking entry point validates the menu price, locks the request
-- and matches returning guests. Only the visit gets the negotiated amount.
create function bls_private.save_panel_visit(request_id uuid,pending_id uuid,guest text,mobile text,
  slot timestamptz,service text,duration_minutes integer,expected_price integer,customer uuid,
  therapist uuid,paid_by text,agreed_paise bigint,out_clock time,room text,other_therapist text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if auth.uid() is null or not public.panel_can('visits') then raise insufficient_privilege; end if;
  if agreed_paise is null or agreed_paise not between 0 and 99999999999
    or (agreed_paise=0 and paid_by is not null) then raise exception 'Invalid amount'; end if;
  result:=public.save_panel_booking(request_id,pending_id,guest,mobile,slot,service,duration_minutes,
    expected_price,customer,therapist,null);
  update public.appointments set amount_paise=agreed_paise,room_no=nullif(btrim(room),''),
    treatment_minutes=duration_minutes,ends_at=bls_private.visit_end(starts_at,out_clock),
    therapist_name=case when therapist is null then nullif(btrim(other_therapist),'') end
    where id=result;
  if paid_by is not null then
    insert into public.payments(appointment_id,amount_paise,method) values(result,agreed_paise,paid_by);
  end if;
  return result;
end $$;

create function bls_private.edit_panel_visit_details(visit uuid,expected_revision uuid,guest text,mobile text,
  slot timestamptz,treatment text,duration_minutes integer,expected_price integer,therapist uuid,
  agreed_paise bigint,out_clock time,room text,other_therapist text,correct_payment uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  a public.appointments%rowtype;
  s public.services%rowtype;
  rate integer;
begin
  if auth.uid() is null or not public.panel_can('visits') then raise insufficient_privilege; end if;
  select * into a from public.appointments where id=visit for update;
  if not found or a.revision is distinct from expected_revision then raise exception 'Visit changed'; end if;
  if a.customer_id is null then
    return public.edit_panel_visit(visit,expected_revision,guest,mobile,slot,treatment,null,null,null);
  end if;
  if slot is not null then
    if not isfinite(slot) or not bls_private.panel_start_allowed(slot) or date_trunc('minute',slot)<>slot
      or (a.status in ('completed','cancelled','no_show') and slot>now())
      or (slot<=now() and not public.active_owner()) then raise exception 'Invalid time'; end if;
    a.starts_at:=slot;
  end if;
  if (guest,mobile) is distinct from (a.guest_name,a.guest_phone) then
    perform public.edit_panel_customer(a.customer_id,a.guest_name,a.guest_phone,guest,mobile);
  end if;
  if therapist is distinct from a.staff_id and therapist is not null then
    perform 1 from public.staff where id=therapist and active for share;
    if not found then raise exception 'Inactive staff'; end if;
  end if;
  if treatment is not null then
    select * into s from public.services where slug=treatment and published for share;
    rate:=case when duration_minutes=s.minutes then s.price
               when duration_minutes=s.extended_minutes then s.extended_price end;
    if rate is null or rate is distinct from expected_price then raise exception 'Rate changed'; end if;
    a.service_slug:=s.slug;
    a.service_title:=s.title;
    a.treatment_minutes:=duration_minutes;
  end if;
  if agreed_paise is null or agreed_paise not between 0 and 99999999999 then raise exception 'Invalid amount'; end if;
  -- An invoice change does not move money. Correct a single full receipt only
  -- when an admin explicitly confirms the same updated amount was received.
  if correct_payment is not null then
    if not public.active_owner() then raise insufficient_privilege; end if;
    update public.payments set amount_paise=agreed_paise
      where id=correct_payment and appointment_id=visit and amount_paise=a.amount_paise and agreed_paise>0;
    if not found then raise exception 'Record changed'; end if;
  end if;
  if (select coalesce(sum(amount_paise),0) from public.payments where appointment_id=visit)>agreed_paise
    then raise exception 'Payment exceeds rate'; end if;
  update public.appointments set starts_at=a.starts_at,ends_at=bls_private.visit_end(a.starts_at,out_clock),
    service_slug=a.service_slug,service_title=a.service_title,treatment_minutes=a.treatment_minutes,
    amount_paise=agreed_paise,staff_id=therapist,room_no=nullif(btrim(room),''),
    therapist_name=case when therapist is null then nullif(btrim(other_therapist),'') end
    where id=visit;
  return true;
end $$;

create or replace function public.delete_panel_record(kind text, record_key text, expected text)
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
    when 'expense_name' then
      delete from public.expense_names where id=record_key::uuid and name=expected;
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


-- The REST endpoints run as the caller. Bind the underlying routines at
-- creation time so callers don't need USAGE on the private schema.
revoke all on function bls_private.save_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text,text) from public,anon,authenticated;
grant execute on function bls_private.save_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text,text) to authenticated;
create function public.save_panel_visit(request_id uuid,pending_id uuid,guest text,mobile text,
  slot timestamptz,service text,duration_minutes integer,expected_price integer,customer uuid,
  therapist uuid,paid_by text,agreed_paise bigint,out_clock time,room text,other_therapist text)
returns uuid language sql security invoker set search_path=''
begin atomic
  select bls_private.save_panel_visit($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15);
end;

revoke all on function bls_private.edit_panel_visit_details(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,bigint,time,text,text,uuid) from public,anon,authenticated;
grant execute on function bls_private.edit_panel_visit_details(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,bigint,time,text,text,uuid) to authenticated;
create function public.edit_panel_visit_details(visit uuid,expected_revision uuid,guest text,mobile text,
  slot timestamptz,treatment text,duration_minutes integer,expected_price integer,therapist uuid,
  agreed_paise bigint,out_clock time,room text,other_therapist text,correct_payment uuid)
returns boolean language sql security invoker set search_path=''
begin atomic
  select bls_private.edit_panel_visit_details($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14);
end;

revoke all on function public.panel_customers(text,timestamptz,uuid,boolean,integer),
  public.save_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text,text),
  public.edit_panel_visit_details(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,bigint,time,text,text,uuid)
  from public,anon,authenticated;
grant execute on function public.panel_customers(text,timestamptz,uuid,boolean,integer),
  public.save_panel_visit(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,uuid,text,bigint,time,text,text),
  public.edit_panel_visit_details(uuid,uuid,text,text,timestamptz,text,integer,integer,uuid,bigint,time,text,text,uuid)
  to authenticated;
-- Include the feature version in the existing access response so the app can
-- keep running against 010 during rollout without a second request per page.
create or replace function public.panel_access() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('role',case when o.staff_id is null then 'admin' else 'staff' end,
    'admin_schema',11,'permissions',o.permissions, 'email',o.login_email)
  from bls_private.owner_devices d
    join bls_private.owners o on o.user_id=d.user_id
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
    left join public.staff t on t.id=o.staff_id
  where o.enabled and o.user_id=auth.uid() and o.session_key_hash is not null
    and (o.staff_id is null or t.active)
    and o.login_email=lower(u.email) and o.login_email=lower(auth.jwt()->>'email')
    and u.email_confirmed_at is not null and nullif(u.phone,'') is null
    and (u.banned_until is null or u.banned_until<=now())
    and s.id=(auth.jwt()->>'session_id')::uuid
    and auth.jwt()->'amr' @> '[{"method":"password"}]'
    and d.started>now()-interval '15 minutes'
    and (s.not_after is null or s.not_after>now())
    and not exists(select from bls_private.revoked r where r.session_id=d.session_id)
$$;

notify pgrst,'reload schema';
commit;
