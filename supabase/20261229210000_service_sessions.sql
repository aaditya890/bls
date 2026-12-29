-- Let a package hold a number of sessions, such as 8 for the Gold Package.
--
-- Empty means one visit, as every service was until now. The website and the
-- panel show the sessions in place of the minutes when it is set. Run this
-- before the code that reads the column goes live.
begin;
set local lock_timeout = '5s';

alter table public.services
  add column sessions integer check (sessions between 2 and 500);

commit;
notify pgrst,'reload schema';
