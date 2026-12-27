-- Run by tests/schema.sh on its throwaway database, with the owner signed in.
-- Which day the dashboard counts a payment on.
begin;
create function pg_temp.taken(ago integer) returns bigint language sql as
  $$ select (public.today_summary()->'money'->(13-ago)->>'taken')::bigint $$;
do $test$
declare
  day date:=(now() at time zone 'Asia/Kolkata')::date;
  at_two timestamptz[]:=array(select ((day-i)+time '14:00') at time zone 'Asia/Kolkata' from generate_series(0,3) i);
  was bigint[]:=array(select pg_temp.taken(i) from generate_series(0,3) i);
  cash bigint:=(public.today_summary()->'methods'->>'cash')::bigint;
  visit uuid;
begin
  -- Written down late from Appointments, and split: both land on the visit's day.
  visit:=public.save_panel_visit(gen_random_uuid(),null,'Late entry','9000000051',at_two[2],
    'potli-massage',60,1699,null,null,'cash',100000,'14:45','01',null);
  assert pg_temp.taken(1)=was[2]+100000 and pg_temp.taken(0)=was[1], 'yesterday''s visit';
  perform public.save_split_visit(gen_random_uuid(),null,'Late split','9000000052',at_two[3],
    'potli-massage',60,1699,null,null,50000,'14:45','01',false,20000,30000);
  assert pg_temp.taken(2)=was[3]+50000 and pg_temp.taken(0)=was[1], 'the day before';
  assert (public.today_summary()->'methods'->>'cash')::bigint=cash+120000, 'the mix keeps every rupee';

  -- Correcting the date takes the money along.
  update public.appointments set starts_at=at_two[4],ends_at=at_two[4]+interval '45 minutes' where id=visit;
  assert pg_temp.taken(1)=was[2] and pg_temp.taken(3)=was[4]+100000, 'corrected date';

  -- Written down in time and paid for later: the day the money came.
  update public.appointments set created_at=at_two[4] where id=visit;
  assert pg_temp.taken(3)=was[4] and pg_temp.taken(0)=was[1]+100000, 'collected later';

  -- Today's visit, and one still ahead, count today.
  perform public.save_panel_visit(gen_random_uuid(),null,'On the day','9000000053',at_two[1],
    'potli-massage',60,1699,null,null,'upi',70000,'14:45','01',null);
  perform public.save_panel_visit(gen_random_uuid(),null,'Ahead','9000000054','2099-04-12 14:00+05:30',
    'potli-massage',60,1699,null,null,'upi',30000,'14:45','01',null);
  assert pg_temp.taken(0)=was[1]+200000, 'today and ahead';
end $test$;
rollback;
