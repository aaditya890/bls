-- Run by tests/schema.sh on its throwaway database, with the owner signed in.
-- A visit closes itself once its out time has passed. Only a visit that is
-- still open moves: one still to come waits, and one somebody called off
-- stays called off.
begin;
set local role authenticated;
do $test$
declare
  today date:=(now() at time zone 'Asia/Kolkata')::date;
  over timestamptz:=((today-1)+time '14:00') at time zone 'Asia/Kolkata';
  gone uuid;
  ahead uuid;
  called_off uuid;
  closed integer;
begin
  assert public.active_owner();
  gone:=public.save_panel_visit(gen_random_uuid(),null,'Out time passed','9000000041',
    over,'potli-massage',60,1699,null,null,null,169900,'14:45','01',null);
  ahead:=public.save_panel_visit(gen_random_uuid(),null,'Still to come','9000000042',
    '2099-04-12 14:00+05:30','potli-massage',60,1699,null,null,null,169900,'14:45','02',null);
  called_off:=public.save_panel_visit(gen_random_uuid(),null,'Called off','9000000043',
    over,'potli-massage',60,1699,null,null,null,169900,'14:45','03',null);
  perform public.change_visit(called_off,'cancelled','booked',
    null::timestamptz,null::text,null::uuid);

  assert (select status from public.appointments where id=gone)='booked',
    'a new panel visit did not start out booked';
  closed:=public.close_due_visits();
  assert closed=1, 'the sweep closed '||closed||' visits, not the one that was over';
  assert (select status from public.appointments where id=gone)='completed',
    'a visit past its out time stayed open';
  assert (select status from public.appointments where id=ahead)='booked',
    'a visit still to come was closed early';
  assert (select status from public.appointments where id=called_off)='cancelled',
    'a cancelled visit was reopened as completed';
  assert public.close_due_visits()=0, 'the sweep closed the same visit twice';
end $test$;
rollback;
