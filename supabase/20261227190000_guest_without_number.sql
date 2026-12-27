-- Let the counter write a visit for a guest who gave no phone number.
--
-- The name is still needed, and a number that is given must still be a
-- 10-digit Indian mobile. The website keeps asking for one: its own function
-- and the check on pending requests are not touched here.
--
-- Returning guests are matched on their number and name together, so a guest
-- without a number matches nobody and gets a customer of their own. Two guests
-- who share a name are never joined by accident. To add a visit to someone who
-- is already in the directory, pick them under Returning guest.
--
-- Each function is rebuilt from the one that is live with only these pieces
-- changed, as in 20261225130000_panel_any_minute.sql. A body that does not
-- match stops the migration.
begin;
set local lock_timeout = '5s';

alter table public.customers alter column phone drop not null;

do $rebuild$
declare
  target record;
  def text;
  rebuilt integer := 0;
begin
  for target in
    select p.oid as fn, v.fschema||'.'||v.fname as label, v.was, v.becomes
      from (values
        -- With this gone a null number passes and any other is still checked.
        ('public','panel_book','mobile is null or mobile !~','mobile !~'),
        ('bls_private','save_customer_visit','mobile is null or mobile !~','mobile !~'),
        ('public','edit_panel_customer','mobile is null or mobile !~','mobile !~'),
        -- A website request must not be linked to a customer with no number.
        ('public','panel_book','mobile<>requested_phone','mobile is distinct from requested_phone'),
        ('public','edit_panel_customer','phone=old_phone','phone is not distinct from old_phone'),
        ('public','delete_panel_record','name||''/''||phone=expected','name||''/''||coalesce(phone,'''')=expected')
      ) v(fschema,fname,was,becomes)
      join pg_namespace n on n.nspname=v.fschema
      join pg_proc p on p.pronamespace=n.oid and p.proname=v.fname
  loop
    -- Read it again each time: two functions are changed in two places.
    def := pg_get_functiondef(target.fn);
    if length(def)-length(replace(def,target.was,'')) <> length(target.was) then
      raise exception 'Expected one "%" in %', target.was, target.label;
    end if;
    execute replace(def,target.was,target.becomes);
    rebuilt := rebuilt+1;
  end loop;
  if rebuilt<>6 then
    raise exception 'Made % changes, expected 6', rebuilt;
  end if;
end $rebuild$;

-- Fail the transaction if the website stopped asking for a number.
do $check$
begin
  perform public.request_appointment('Number check',null,'2099-01-01 15:00:00+05:30'::timestamptz,null::text);
  raise exception 'Website number check missing';
exception when raise_exception then
  if sqlerrm <> 'Invalid contact' then raise; end if;
end $check$;

commit;
notify pgrst,'reload schema';
