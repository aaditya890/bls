-- Let the admin decide, for each staff login and each tab of the panel, who
-- may view, add, edit and delete, and make that login without leaving the
-- panel.
--
-- Until now one permission opened a whole tab: seeing, adding and changing
-- together. A tab's own name now means seeing it and nothing more, and
-- <tab>_add, <tab>_edit and <tab>_delete sit on top of it. None of the three
-- works without the first. Customers, the staff list and the dashboard get
-- permissions of their own.
--
-- A staff login keeps exactly what it can do today. Nobody is given a delete.
--
-- Correcting or deleting a payment, granting access and extra charges stay
-- with the admin.
begin;
set local lock_timeout = '5s';

alter table bls_private.owners drop constraint owners_permissions_check;
update bls_private.owners o set permissions=(
  select coalesce(array_agg(distinct k.key order by k.key),'{}') from (
    select unnest(o.permissions) as key
    union all select 'dashboard' where o.enabled
    union all select unnest(array['visits_add','visits_edit','customers','customers_add','customers_edit'])
      where 'visits'=any(o.permissions)
    union all select tab||action from unnest(array['services','expenses','website']) tab
      cross join unnest(array['_add','_edit']) action
      where tab=any(o.permissions)
  ) k)
  where o.staff_id is not null;
alter table bls_private.owners add constraint owners_permissions_check check (
  permissions <@ array['dashboard',
    'visits','visits_add','visits_edit','visits_delete',
    'customers','customers_add','customers_edit','customers_delete',
    'services','services_add','services_edit','services_delete',
    'staff','staff_add','staff_edit','staff_delete',
    'expenses','expenses_add','expenses_edit','expenses_delete',
    'website','website_add','website_edit','website_delete']::text[]
  and ('visits'=any(permissions) or not permissions && array['visits_add','visits_edit','visits_delete']::text[])
  and ('customers'=any(permissions) or not permissions && array['customers_add','customers_edit','customers_delete']::text[])
  and ('services'=any(permissions) or not permissions && array['services_add','services_edit','services_delete']::text[])
  and ('staff'=any(permissions) or not permissions && array['staff_add','staff_edit','staff_delete']::text[])
  and ('expenses'=any(permissions) or not permissions && array['expenses_add','expenses_edit','expenses_delete']::text[])
  and ('website'=any(permissions) or not permissions && array['website_add','website_edit','website_delete']::text[]));

-- What each login can read and write directly. A customer's page is the list of
-- their visits, and a visit carries its customer's name and number, so either
-- tab reads the same three tables. Which page opens is decided by the panel.
alter policy customer_read on public.customers
  using ((select public.panel_can('customers')) or (select public.panel_can('visits')));
alter policy visit_read on public.appointments
  using ((select public.panel_can('visits')) or (select public.panel_can('customers')));
alter policy payment_read on public.payments
  using ((select public.panel_can('visits')) or (select public.panel_can('customers')));

drop policy menu_access on public.services;
create policy menu_read on public.services for select to authenticated
  using ((select public.panel_can('services')));
create policy menu_add on public.services for insert to authenticated
  with check ((select public.panel_can('services_add')));
create policy menu_edit on public.services for update to authenticated
  using ((select public.panel_can('services_edit')))
  with check ((select public.panel_can('services_edit')));

create policy staff_read on public.staff for select to authenticated
  using ((select public.panel_can('staff')));
create policy staff_add on public.staff for insert to authenticated
  with check ((select public.panel_can('staff_add')));
create policy staff_edit on public.staff for update to authenticated
  using ((select public.panel_can('staff_edit')))
  with check ((select public.panel_can('staff_edit')));

alter policy expense_create on public.expenses
  with check ((select public.panel_can('expenses_add')) and group_id is not null);
alter policy expense_edit on public.expenses
  using ((select public.panel_can('expenses_edit')))
  with check ((select public.panel_can('expenses_edit')) and group_id is not null);
drop policy expense_access on public.expense_groups;
create policy expense_group_read on public.expense_groups for select to authenticated
  using ((select public.panel_can('expenses')));
create policy expense_group_add on public.expense_groups for insert to authenticated
  with check ((select public.panel_can('expenses_add')));
create policy expense_group_edit on public.expense_groups for update to authenticated
  using ((select public.panel_can('expenses_edit')))
  with check ((select public.panel_can('expenses_edit')));
drop policy expense_name_access on public.expense_names;
create policy expense_name_read on public.expense_names for select to authenticated
  using ((select public.panel_can('expenses')));
create policy expense_name_add on public.expense_names for insert to authenticated
  with check ((select public.panel_can('expenses_add')));
create policy expense_name_edit on public.expense_names for update to authenticated
  using ((select public.panel_can('expenses_edit')))
  with check ((select public.panel_can('expenses_edit')));
-- This trigger locks the expense name it copies from, and row level security
-- counts a lock as a change. It has to look the name up as itself, or a login
-- that may add an expense but not edit one could not add any.
alter function bls_private.expense_details() security definer;

drop policy website_access on public.guest_reviews;
create policy review_read on public.guest_reviews for select to authenticated
  using ((select public.panel_can('website')));
create policy review_add on public.guest_reviews for insert to authenticated
  with check ((select public.panel_can('website_add')));
create policy review_edit on public.guest_reviews for update to authenticated
  using ((select public.panel_can('website_edit')))
  with check ((select public.panel_can('website_edit')));
alter policy website_update on public.site_settings
  using ((select public.panel_can('website_edit')))
  with check ((select public.panel_can('website_edit')));

-- The functions that write a visit, its guest or its payment run past those
-- rules, so each asks for itself. Every one is rebuilt from the function that
-- is live with that single check changed, as in
-- 20261225130000_panel_any_minute.sql, so nothing else in a long body can
-- drift. A body that does not match stops the migration.
--
-- Confirming a website request changes a visit that is already there, so it is
-- an edit. A visit written down from Customers is an addition to that tab.
do $gate$
declare
  target record;
  def text;
  rebuilt integer := 0;
begin
  for target in
    select p.oid as fn, v.fschema||'.'||v.fname as label, v.was, v.becomes
      from (values
        ('public','panel_book','public.panel_can(''visits'')',
          'public.panel_can(case when pending_id is null then ''visits_add'' else ''visits_edit'' end)'),
        ('public','save_panel_booking','public.panel_can(''visits'')',
          'public.panel_can(case when pending_id is null then ''visits_add'' else ''visits_edit'' end)'),
        ('bls_private','save_panel_visit','public.panel_can(''visits'')',
          'public.panel_can(case when pending_id is null then ''visits_add'' else ''visits_edit'' end)'),
        ('bls_private','save_customer_visit','public.panel_can(''visits'')','public.panel_can(''customers_add'')'),
        ('public','change_visit','public.panel_can(''visits'')','public.panel_can(''visits_edit'')'),
        ('public','edit_panel_visit','public.panel_can(''visits'')','public.panel_can(''visits_edit'')'),
        ('bls_private','edit_panel_visit_details','public.panel_can(''visits'')','public.panel_can(''visits_edit'')'),
        ('public','collect_visit_payment','public.panel_can(''visits'')','public.panel_can(''visits_edit'')'),
        ('bls_private','split_visit_payment','public.panel_can(''visits'')','public.panel_can(''visits_edit'')'),
        -- Correcting the name or number on a visit corrects the customer too.
        ('public','edit_panel_customer','public.panel_can(''visits'')',
          '(public.panel_can(''customers_edit'') or public.panel_can(''visits_edit''))'),
        ('bls_private','therapist_directory','(select public.panel_can(''visits''))',
          '((select public.panel_can(''visits'')) or (select public.panel_can(''customers'')))'),
        ('public','today_summary','from bounds b join week w on w.dt=b.today',
          'from bounds b join week w on w.dt=b.today where (select public.panel_can(''dashboard''))'),
        ('public','delete_panel_record','public.active_owner()',
          'public.panel_can(case kind when ''visit'' then ''visits_delete'''
          ' when ''customer'' then ''customers_delete'' when ''service'' then ''services_delete'''
          ' when ''staff'' then ''staff_delete'' when ''group'' then ''expenses_delete'''
          ' when ''expense_name'' then ''expenses_delete'' when ''expense'' then ''expenses_delete'''
          ' when ''review'' then ''website_delete'' when ''announcement'' then ''website_delete'' end)')
      ) v(fschema,fname,was,becomes)
      join pg_namespace n on n.nspname=v.fschema
      join pg_proc p on p.pronamespace=n.oid and p.proname=v.fname
  loop
    def := pg_get_functiondef(target.fn);
    if length(def)-length(replace(def,target.was,'')) <> length(target.was) then
      raise exception 'Expected one permission check in %', target.label;
    end if;
    execute replace(def,target.was,target.becomes);
    rebuilt := rebuilt+1;
  end loop;
  if rebuilt<>13 then
    raise exception 'Rebuilt % functions, expected 13', rebuilt;
  end if;
end $gate$;

-- Cash and UPI on a new visit. It used to hand the money to
-- split_visit_payment, which takes the edit permission, so a login that may
-- only add could not write one. The two receipts are part of adding the visit
-- and are written here. They must still make up the agreed amount.
create or replace function public.save_split_visit(request_id uuid,pending_id uuid,guest text,mobile text,
  slot timestamptz,service text,duration_minutes integer,expected_price integer,customer uuid,
  therapist uuid,agreed_paise bigint,out_clock time,room text,completed boolean,
  cash_paise bigint,upi_paise bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if auth.uid() is null or public.panel_can(case when completed then 'customers_add'
      when pending_id is null then 'visits_add' else 'visits_edit' end) is not true
    then raise insufficient_privilege; end if;
  if completed is null or (completed and pending_id is not null) then raise exception 'Visit changed'; end if;
  if cash_paise is null or upi_paise is null or cash_paise not between 1 and 99999999999
    or upi_paise not between 1 and 99999999999 then raise exception 'Invalid split'; end if;
  if cash_paise+upi_paise is distinct from agreed_paise then raise exception 'Invalid split'; end if;
  if completed then
    result:=public.save_customer_visit(request_id,guest,mobile,slot,service,duration_minutes,
      expected_price,customer,therapist,null,agreed_paise,out_clock,room);
  else
    result:=public.save_panel_visit(request_id,pending_id,guest,mobile,slot,service,duration_minutes,
      expected_price,customer,therapist,null,agreed_paise,out_clock,room,null);
  end if;
  insert into public.payments(appointment_id,amount_paise,method)
    values (result,cash_paise,'cash'),(result,upi_paise,'upi');
  return result;
end $$;

-- Give a staff member a login, change what it may do, or give it a new
-- password. An email nobody has used yet gets an account of its own here, so
-- the admin never has to make one in Supabase first.
--
-- The password is stored only as the bcrypt hash Supabase Auth checks against.
-- Nobody can read it back, the admin included; a forgotten one is replaced.
--
-- An account that belongs to the admin or to another staff member is refused
-- before anything about it is changed.
drop function public.set_staff_access(uuid,text,text[],boolean);
create function public.set_staff_access(person uuid, login text, areas text[], allow_login boolean,
  secret text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  mail text := lower(btrim(login));
  found_user record;
  account uuid;
  previous uuid;
  admin_key bytea;
  created boolean := false;
begin
  if not public.active_owner() then raise insufficient_privilege; end if;
  if secret is not null and (length(secret)<12 or octet_length(secret)>72)
    then raise exception 'Invalid password'; end if;
  perform 1 from public.staff where id=person and (active or not allow_login) for update;
  if not found then raise exception 'Inactive staff'; end if;
  select user_id into previous from bls_private.owners where staff_id=person;

  if allow_login then
    if mail is null or length(mail)>254 or mail !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      then raise exception 'Invalid email'; end if;
    select u.id,u.phone,u.deleted_at,u.email_confirmed_at into found_user
      from auth.users u where lower(u.email)=mail and not u.is_sso_user;
    account := found_user.id;
    if exists(select from bls_private.owners o where o.user_id=account and o.staff_id is distinct from person)
      or (previous is not null and previous is distinct from account) then raise exception 'Already linked'; end if;
    if account is null then
      if secret is null then raise exception 'Password needed'; end if;
      account := gen_random_uuid();
      created := true;
      -- Supabase Auth cannot read an account whose token columns are null.
      insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
          raw_app_meta_data,raw_user_meta_data,created_at,updated_at,
          confirmation_token,recovery_token,email_change_token_new,email_change)
        values('00000000-0000-0000-0000-000000000000',account,'authenticated','authenticated',mail,
          extensions.crypt(secret,extensions.gen_salt('bf',10)),now(),
          '{"provider":"email","providers":["email"]}','{"email_verified":true}',now(),now(),'','','','');
      insert into auth.identities(provider_id,user_id,identity_data,provider,created_at,updated_at)
        values(account::text,account,jsonb_build_object('sub',account::text,'email',mail,
          'email_verified',true,'phone_verified',false),'email',now(),now());
    elsif found_user.deleted_at is not null or nullif(found_user.phone,'') is not null
      or (found_user.email_confirmed_at is null and secret is null) then
      raise exception 'Verified account required';
    end if;
  else
    account := previous;
  end if;
  if secret is not null and not created and account is not null then
    update auth.users set encrypted_password=extensions.crypt(secret,extensions.gen_salt('bf',10)),
      email_confirmed_at=coalesce(email_confirmed_at,now()),updated_at=now() where id=account;
  end if;

  if allow_login then
    select session_key_hash into admin_key from bls_private.owners where user_id=auth.uid();
    insert into bls_private.owners(user_id,login_email,enabled,session_key_hash,staff_id,permissions)
      values(account,mail,true,admin_key,person,areas)
      on conflict (user_id) do update set enabled=true,session_key_hash=excluded.session_key_hash,
        permissions=excluded.permissions,login_email=excluded.login_email
        where bls_private.owners.staff_id=excluded.staff_id;
  else
    -- Switched off, not forgotten: the ticks are there when it is switched on.
    update bls_private.owners set enabled=false,permissions=areas where staff_id=person;
  end if;
  insert into bls_private.revoked(session_id) select session_id from bls_private.owner_devices
    where user_id=previous on conflict do nothing;
  return true;
end $$;
revoke all on function public.set_staff_access(uuid,text,text[],boolean,text) from public,anon,authenticated;
grant execute on function public.set_staff_access(uuid,text,text[],boolean,text) to authenticated;

-- Stop before committing if a function that can write still asks only for
-- permission to see, or if extra charges are no longer the admin's alone.
do $check$
begin
  if exists (
    select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','bls_private') and p.provolatile='v'
      and p.prosrc ~ 'panel_can\(''(visits|customers|services|staff|expenses|website)''\)'
  ) then raise exception 'A write still asks only to see'; end if;
  if (select array_agg(pg_get_expr(polqual,polrelid)||' / '||pg_get_expr(polwithcheck,polrelid))
      from pg_policy where polrelid='public.extra_charges'::regclass)
    is distinct from array['( SELECT active_owner() AS active_owner) / ( SELECT active_owner() AS active_owner)']
    then raise exception 'Unexpected extra charge policy'; end if;
  if has_function_privilege('anon','public.set_staff_access(uuid,text,text[],boolean,text)','EXECUTE')
    then raise exception 'Staff access is open to the website'; end if;
end $check$;

commit;
notify pgrst,'reload schema';
