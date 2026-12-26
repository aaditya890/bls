-- Let the admin decide, for each staff login, who may see appointments, who
-- may change them and who may delete them.
--
-- Until now one permission, 'visits', opened all of it except deleting, which
-- was the admin's alone. 'visits' now means seeing and nothing more. Two new
-- ones sit on top of it: 'visits_edit' to add, change and take payment, and
-- 'visits_delete' to delete. Neither works without 'visits'.
--
-- A login that has 'visits' today keeps exactly what it can do today, so it is
-- given 'visits_edit' here and not 'visits_delete'.
--
-- Everything else stays with the admin: correcting or deleting a payment,
-- deleting a customer, staff, permissions and extra charges.
begin;
set local lock_timeout = '5s';

alter table bls_private.owners drop constraint owners_permissions_check;
update bls_private.owners set permissions=permissions||array['visits_edit']
  where 'visits'=any(permissions);
alter table bls_private.owners add constraint owners_permissions_check check (
  permissions <@ array['visits','visits_edit','visits_delete','services','expenses','website']::text[]
  and ('visits'=any(permissions) or not permissions && array['visits_edit','visits_delete']::text[]));

-- Every function that writes a visit, its guest or its payment asks for the
-- edit permission. Each is rebuilt from the one that is live with that single
-- word changed, as in 20261225130000_panel_any_minute.sql, so nothing else in
-- a long body can drift. A body that does not match stops the migration.
do $gate$
declare
  target record;
  def text;
  seeing constant text := 'panel_can(''visits'')';
  changing constant text := 'panel_can(''visits_edit'')';
  rebuilt integer := 0;
begin
  for target in
    select p.oid as fn, v.fschema||'.'||v.fname as label
      from (values
        ('public','panel_book'),
        ('public','save_panel_booking'),
        ('public','change_visit'),
        ('public','edit_panel_visit'),
        ('public','edit_panel_customer'),
        ('public','collect_visit_payment'),
        ('public','save_split_visit'),
        ('bls_private','save_panel_visit'),
        ('bls_private','edit_panel_visit_details'),
        ('bls_private','save_customer_visit'),
        ('bls_private','split_visit_payment')
      ) v(fschema,fname)
      join pg_namespace n on n.nspname=v.fschema
      join pg_proc p on p.pronamespace=n.oid and p.proname=v.fname
  loop
    def := pg_get_functiondef(target.fn);
    if length(def)-length(replace(def,seeing,'')) <> length(seeing) then
      raise exception 'Expected one permission check in %', target.label;
    end if;
    execute replace(def,seeing,changing);
    rebuilt := rebuilt+1;
  end loop;
  if rebuilt<>11 then
    raise exception 'Rebuilt % functions, expected 11', rebuilt;
  end if;
end $gate$;

-- Deleting a visit is the one deletion a staff login can be given.
do $delete$
declare
  def text := pg_get_functiondef('public.delete_panel_record(text,text,text)'::regprocedure);
  admin_only constant text :=
    'if not public.active_owner() then raise insufficient_privilege; end if;';
  or_granted constant text :=
    'if not public.active_owner() and (kind is distinct from ''visit'''
    ' or not public.panel_can(''visits_delete'')) then raise insufficient_privilege; end if;';
begin
  if length(def)-length(replace(def,admin_only,'')) <> length(admin_only) then
    raise exception 'Expected one admin check in delete_panel_record';
  end if;
  execute replace(def,admin_only,or_granted);
end $delete$;

-- Stop before committing if a function that can write still asks only for
-- permission to see, or if extra charges are no longer the admin's alone.
do $check$
begin
  if exists (
    select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','bls_private') and p.provolatile='v'
      and position('panel_can(''visits'')' in p.prosrc)>0
  ) then raise exception 'A write still asks only to see visits'; end if;
  if (select array_agg(pg_get_expr(polqual,polrelid)||' / '||pg_get_expr(polwithcheck,polrelid))
      from pg_policy where polrelid='public.extra_charges'::regclass)
    is distinct from array['( SELECT active_owner() AS active_owner) / ( SELECT active_owner() AS active_owner)']
    then raise exception 'Unexpected extra charge policy'; end if;
end $check$;

commit;
notify pgrst,'reload schema';
