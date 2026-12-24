-- public.rls_auto_enable() backs the `ensure_rls` ddl_command_end event trigger,
-- which enables row level security on newly created public tables.
--
-- That function and its trigger were created directly in the database, not by these
-- migrations, so it kept Postgres' default EXECUTE grant to PUBLIC and the security
-- advisor flagged it as callable by anon/authenticated. Nothing could actually call
-- it -- a function returning `event_trigger` can only be invoked by the event trigger
-- machinery, and PostgREST will not expose it -- but the open grant does not match the
-- revoke-then-grant pattern the rest of this schema uses.
--
-- Firing an event trigger does not check EXECUTE on its function, so `ensure_rls`
-- keeps working after this.
--
-- The guard matters: on a database rebuilt from these migrations alone the function
-- does not exist, and an unguarded REVOKE would raise "function does not exist" and
-- abort the run. to_regprocedure() returns NULL instead of raising, so this file is a
-- no-op there. Note that such a rebuild also has no `ensure_rls` trigger at all.
begin;

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$$;

commit;
