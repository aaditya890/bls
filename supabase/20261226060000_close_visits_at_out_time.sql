-- Close a visit when its out time has passed, without anyone saying so.
--
-- Until now 'completed' was only ever reached by hand, from a Mark completed
-- button in the panel. The counter does not go back to a visit once the guest
-- has left, so visits sat at 'booked' for good: the dashboard's completed
-- count, the charts and every customer's visit count were all counting the
-- clicking, not the visiting.
--
-- The out time already says when the visit ended, so that is what decides it.
-- Only a visit that is still open moves: 'cancelled' and 'no_show' are
-- somebody's decision and are left alone, and 'pending' is a website booking
-- nobody has confirmed, which was never a visit.
begin;
set local lock_timeout = '5s';

-- Only open visits, keyed by the time that closes them, so the sweep below
-- reads an index the size of the day rather than the whole history.
create index if not exists visits_due_to_close
  on public.appointments(ends_at) where status in ('booked','in_progress');

create or replace function public.close_due_visits()
returns integer language plpgsql security definer set search_path='' as $$
declare closed integer;
begin
  -- No panel_can() gate: this applies a rule the clock has already decided,
  -- so it is not a choice anybody makes and not one to be allowed or refused.
  -- A staff member who may not touch visits still sees counts that are right.
  update public.appointments set status='completed'
    where status in ('booked','in_progress') and ends_at < now();
  get diagnostics closed = row_count;
  return closed;
end $$;
revoke all on function public.close_due_visits() from public,anon;
grant execute on function public.close_due_visits() to authenticated;

-- Everything written before today that is already over.
select public.close_due_visits();

notify pgrst,'reload schema';
commit;
