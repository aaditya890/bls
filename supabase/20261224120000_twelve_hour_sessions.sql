-- Hold a signed-in device for twelve hours instead of fifteen minutes.
-- Only the window changes. Every other identity and revocation check stays.
-- Supabase Auth must issue access tokens that live at least as long, or the
-- token expires first and the panel signs the device out early.
begin;
set local lock_timeout = '5s';

create or replace function public.panel_access() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('role',case when o.staff_id is null then 'admin' else 'staff' end,
    'admin_schema',11,'permissions',o.permissions, 'email',o.login_email)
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

create or replace function public.list_owner_devices()
returns table(sid uuid, started timestamptz, current_device boolean, device text)
language sql stable security definer set search_path='' as $$
  select d.session_id,d.started,d.session_id=(auth.jwt()->>'session_id')::uuid,d.device
  from bls_private.owner_devices d join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
  where (select public.panel_access()) is not null and d.user_id=auth.uid()
    and d.started>now()-interval '12 hours' and (s.not_after is null or s.not_after>now())
    and not exists(select from bls_private.revoked r where r.session_id=d.session_id)
  order by d.started desc
$$;

-- Keep clearing a device's own stale rows on each fresh sign-in.
create or replace function public.register_owner_device(session_key text, device_name text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if (auth.jwt()->'amr' @> '[{"method":"password"}]') is not true then
    return false;
  end if;

  insert into bls_private.owner_devices(session_id, user_id, started, device)
    select s.id, u.id, s.created_at, device_name
      from bls_private.owners o
      join auth.users u on u.id=o.user_id
      join auth.sessions s on s.user_id=o.user_id
     where o.enabled and o.user_id=auth.uid()
       and o.session_key_hash=pg_catalog.sha256(convert_to(session_key,'UTF8'))
       and o.login_email=lower(u.email) and o.login_email=lower(auth.jwt()->>'email')
       and u.email_confirmed_at is not null and nullif(u.phone,'') is null
       and (u.banned_until is null or u.banned_until<=now())
       and s.id=(auth.jwt()->>'session_id')::uuid
       and s.created_at>now()-interval '1 minute'
       and (s.not_after is null or s.not_after>now())
       and not exists(select from bls_private.revoked r where r.session_id=s.id)
    on conflict (session_id) do nothing;
  if not found then return false; end if;
  delete from bls_private.owner_devices
    where user_id=auth.uid() and started<=now()-interval '12 hours';
  return true;
end $$;

commit;
notify pgrst,'reload schema';
