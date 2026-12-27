-- Let the admin delete a visit that has money on it.
--
-- A payment or an extra charge used to stop the delete, so a wrong entry could
-- only be cancelled. The admin's delete now takes the visit's payments and
-- extra charges with it, in one step, and they leave every total that counted
-- them. A visit that changed since the dialog was opened is still refused, and
-- then nothing on it is touched.
--
-- Only the admin may remove a payment, so a staff login with Delete for
-- Appointments is still refused by the foreign keys when a visit has a payment
-- or an extra charge.
--
-- The function is rebuilt from the one that is live, as in
-- 20261225130000_panel_any_minute.sql. A body that does not match stops the
-- migration.
begin;
set local lock_timeout = '5s';

do $rebuild$
declare
  def text := pg_get_functiondef('public.delete_panel_record(text,text,text)'::regprocedure);
  was constant text := $was$delete from public.appointments where id=record_key::uuid and revision is not distinct from nullif(expected,'')::uuid;$was$;
  money constant text := $money$if public.active_owner() then
        -- Hold the visit first, so no payment or charge can join it meanwhile.
        perform 1 from public.appointments where id=record_key::uuid
          and revision is not distinct from nullif(expected,'')::uuid for update;
        if not found then raise exception 'Record changed'; end if;
        delete from public.extra_charges where appointment_id=record_key::uuid;
        delete from public.payments where appointment_id=record_key::uuid;
      end if;
      $money$;
begin
  if (length(def)-length(replace(def,was,'')))/length(was) <> 1
    then raise exception 'Unexpected delete_panel_record'; end if;
  execute replace(def,was,money||was);
end $rebuild$;

do $check$
begin
  if has_function_privilege('anon','public.delete_panel_record(text,text,text)','EXECUTE')
    or not has_function_privilege('authenticated','public.delete_panel_record(text,text,text)','EXECUTE')
    or has_table_privilege('authenticated','public.payments','DELETE')
    or has_table_privilege('authenticated','public.appointments','DELETE')
    then raise exception 'Unexpected delete permissions'; end if;
end $check$;

commit;
notify pgrst,'reload schema';
