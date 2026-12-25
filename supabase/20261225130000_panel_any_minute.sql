-- Filling the form takes a minute or two, so a visit written at the current
-- time kept being refused for having just slipped into the past, and a booking
-- for the same minute for having slipped the other way. At the counter the
-- start time records when the guest was seen; the clock is not a gate.
--
-- Each function is rebuilt from the one that is live with that single
-- condition cut out, rather than retyped, so nothing else in a long body can
-- drift. The cut has to be there and has to be the only one of its kind: a
-- body that does not match stops the whole migration.
--
-- The website is untouched. So is the rule that a member of staff who is not
-- the owner may only write a visit dated today.
begin;
set local lock_timeout = '5s';

do $cut$
declare
  target record;
  def text;
  rebuilt integer := 0;
begin
  for target in
    select p.oid as fn, v.cut as cut, v.fschema||'.'||v.fname as label
      from (values
        ('public','panel_book',' or (not walk_in and slot<=now())'),
        ('public','change_visit',' or slot<=now()'),
        ('public','edit_panel_visit',' or slot<=now()'),
        ('bls_private','save_customer_visit',' or slot>now()')
      ) v(fschema,fname,cut)
      join pg_namespace n on n.nspname=v.fschema
      join pg_proc p on p.pronamespace=n.oid and p.proname=v.fname
  loop
    def := pg_get_functiondef(target.fn);
    if position(target.cut in def)=0 then
      raise exception 'Nothing to cut in %', target.label;
    end if;
    if length(def)-length(replace(def,target.cut,'')) <> length(target.cut) then
      raise exception 'Cut is not unique in %', target.label;
    end if;
    execute replace(def,target.cut,'');
    rebuilt := rebuilt+1;
  end loop;
  if rebuilt<>4 then
    raise exception 'Rebuilt % functions, expected 4', rebuilt;
  end if;
end $cut$;

-- Fail the transaction if the website's own cutoff went with them.
do $check$
begin
  perform public.request_appointment('Minute check','9000000000','2099-01-01 22:00:00+05:30'::timestamptz,null::text);
  raise exception 'Public cutoff missing';
exception when raise_exception then
  if sqlerrm <> 'Invalid time' then raise; end if;
end $check$;

commit;
notify pgrst,'reload schema';
