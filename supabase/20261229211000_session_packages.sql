-- The four session packages. Run this after the code that shows sessions is
-- live, or the website would show them as 60 minutes long.
--
-- How long one session lasts is not decided yet. The 60 only fills a column the
-- booking functions need, and no page shows it for a package with sessions.
begin;

insert into public.services
  (slug,title,description,minutes,price,sessions,category,display_order,published)
values
  ('silver-package', 'Silver Package', '4 therapy sessions to begin a regular spa routine.', 60, 6999, 4, 'Packages', 18, true),
  ('gold-package', 'Gold Package', '8 therapy sessions, so your next visit is already taken care of.', 60, 9999, 8, 'Packages', 19, true),
  ('platinum-package', 'Platinum Package', '13 therapy sessions for guests who make time to unwind.', 60, 14999, 13, 'Packages', 20, true),
  ('diamond-package', 'Diamond Package', '30 therapy sessions for guests who love coming back.', 60, 34999, 30, 'Packages', 21, true);

commit;
