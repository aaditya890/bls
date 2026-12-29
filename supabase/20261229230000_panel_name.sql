-- Say who is signed in at the top of the panel. A staff login is linked to a
-- staff profile and takes its name from there. The admin has no profile, so an
-- optional name is kept beside the login; until one is set the panel shows the
-- spa's own name. Who may sign in, and what they may do, does not change.
begin;
set local lock_timeout = '5s';

alter table bls_private.owners add column display_name text
  check (length(btrim(display_name)) between 1 and 80);

create or replace function public.panel_access() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('role',case when o.staff_id is null then 'admin' else 'staff' end,
    'admin_schema',11,'permissions',o.permissions, 'email',o.login_email,
    'name',coalesce(t.name,o.display_name))
  from bls_private.owner_devices d
    join bls_private.owners o on o.user_id=d.user_id
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
    left join public.staff t on t.id=o.staff_id
  where o.enabled and o.user_id=auth.uid() and o.session_key_hash is not null
    and (o.staff_id is null or t.active)
    and o.login_email=lower(u.email) and o.login_email=lower(auth.jwt()->>'email')
    and u.email_confirmed_at is not null and nullif(u.phone,'') is null
    and (u.banned_until is null or u.banned_until<=now())
    and s.id=(auth.jwt()->>'session_id')::uuid
    and auth.jwt()->'amr' @> '[{"method":"password"}]'
    and d.started>now()-interval '12 hours'
    and (s.not_after is null or s.not_after>now())
    and not exists(select from bls_private.revoked r where r.session_id=d.session_id)
$$;

commit;
notify pgrst,'reload schema';
