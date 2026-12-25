-- `ensure_rls` and the function behind it were created straight in the Sydney
-- database, never by a migration, so a database rebuilt from this directory had
-- no such trigger -- 20261224113000_revoke_rls_auto_enable.sql says as much. The
-- move to a new project is the first time that gap has to be closed, so both are
-- written down here. The function body below is byte-for-byte the live one: it
-- was read back out of `pg_proc.prosrc`, and its md5 is checked against the live
-- value, because its odd indentation (five spaces before IF, ELSE and END IF) is
-- what a dump of the Sydney database will contain, and a rebuilt project should
-- not differ from it by so much as a space.
--
-- The revoke has to live in this file too. The earlier migration only revokes a
-- function that already exists, and on a fresh database this file is what brings
-- it into being, so without the revoke below a rebuilt project would keep
-- Postgres' default EXECUTE grant to PUBLIC and the security advisor would flag
-- it again. Firing an event trigger does not check EXECUTE on its function, so
-- revoking does not stop `ensure_rls` working.
begin;

create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path to 'pg_catalog'
as $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

revoke all on function public.rls_auto_enable() from public, anon, authenticated;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();

commit;
