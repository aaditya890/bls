-- Let the admin open extra charges to a staff login.
--
-- They were the admin's alone. A staff login can now be given them in the same
-- four parts as a tab: charges to see them and their summary, charges_add,
-- charges_edit and charges_delete. The three need the first, and the first
-- needs Appointments, because the charges sit on its visits. The admin keeps
-- what the admin has, and no staff login is given any of it here.
--
-- today_summary() runs as the caller, so whoever can see the charges has them
-- in the dashboard's totals, and for everyone else the totals stay the payments
-- alone.
begin;
set local lock_timeout = '5s';

alter table bls_private.owners drop constraint owners_permissions_check;
alter table bls_private.owners add constraint owners_permissions_check check (
  permissions <@ array['dashboard',
    'visits','visits_add','visits_edit','visits_delete',
    'charges','charges_add','charges_edit','charges_delete',
    'customers','customers_add','customers_edit','customers_delete',
    'services','services_add','services_edit','services_delete',
    'staff','staff_add','staff_edit','staff_delete',
    'expenses','expenses_add','expenses_edit','expenses_delete',
    'website','website_add','website_edit','website_delete']::text[]
  and ('visits'=any(permissions) or not permissions && array['visits_add','visits_edit','visits_delete','charges']::text[])
  and ('charges'=any(permissions) or not permissions && array['charges_add','charges_edit','charges_delete']::text[])
  and ('customers'=any(permissions) or not permissions && array['customers_add','customers_edit','customers_delete']::text[])
  and ('services'=any(permissions) or not permissions && array['services_add','services_edit','services_delete']::text[])
  and ('staff'=any(permissions) or not permissions && array['staff_add','staff_edit','staff_delete']::text[])
  and ('expenses'=any(permissions) or not permissions && array['expenses_add','expenses_edit','expenses_delete']::text[])
  and ('website'=any(permissions) or not permissions && array['website_add','website_edit','website_delete']::text[]));

-- panel_can() is true for the admin whatever is asked of it.
drop policy owner_access on public.extra_charges;
create policy charge_read on public.extra_charges for select to authenticated
  using ((select public.panel_can('charges')));
create policy charge_add on public.extra_charges for insert to authenticated
  with check ((select public.panel_can('charges_add')));
create policy charge_edit on public.extra_charges for update to authenticated
  using ((select public.panel_can('charges_edit')))
  with check ((select public.panel_can('charges_edit')));
create policy charge_delete on public.extra_charges for delete to authenticated
  using ((select public.panel_can('charges_delete')));

-- The summary asks for itself as well. Only that check changes, taken from the
-- function that is live, and a body that does not match stops the migration.
do $summary$
declare
  def text:=pg_get_functiondef('public.extra_charge_summary(integer,integer)'::regprocedure);
  was constant text:='public.active_owner()';
begin
  if (length(def)-length(replace(def,was,'')))/length(was)<>1
    then raise exception 'Unexpected extra charge summary'; end if;
  execute replace(def,was,'public.panel_can(''charges'')');
end $summary$;

do $check$
begin
  if (select count(*)<>4 or not bool_and(
        concat(pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid)) like '%panel_can(''charges%')
      from pg_policy where polrelid='public.extra_charges'::regclass)
    then raise exception 'Unexpected extra charge policy'; end if;
  if has_table_privilege('anon','public.extra_charges','SELECT')
    or has_function_privilege('anon','public.extra_charge_summary(integer,integer)','EXECUTE')
    then raise exception 'Extra charges are open to the website'; end if;
  if exists(select from bls_private.owners where 'charges'=any(permissions))
    then raise exception 'A staff login already has extra charges'; end if;
end $check$;

commit;
notify pgrst,'reload schema';
