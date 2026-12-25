-- Staff pick a drawn portrait rather than uploading a photo. The column holds
-- the portrait's key; the panel owns the set of drawings, so adding one later
-- needs no migration. The shape check keeps anything stray out of the row.
begin;
set local lock_timeout = '5s';

alter table public.staff add column if not exists avatar text;
alter table public.staff drop constraint if exists staff_avatar_shape;
alter table public.staff add constraint staff_avatar_shape
  check (avatar is null or avatar ~ '^[a-z]{3,16}$') not valid;
alter table public.staff validate constraint staff_avatar_shape;

commit;
notify pgrst,'reload schema';
