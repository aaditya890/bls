-- Only registered, live password sessions can use the owner policies.
-- Set login_email and session_key_hash for the intended owner during provisioning.
begin;

alter table bls_private.owners
  add column session_key_hash bytea check (octet_length(session_key_hash) = 32);

create table bls_private.owner_devices (
  session_id uuid primary key,
  user_id uuid not null references bls_private.owners(user_id) on delete cascade,
  started timestamptz not null,
  device text not null check (length(device) between 1 and 64)
);
alter table bls_private.owner_devices enable row level security;
revoke all on bls_private.owner_devices from public, anon, authenticated;
revoke execute on function public.start_owner_login(), public.finish_owner_login(uuid)
  from public, anon, authenticated;

create function public.register_owner_device(session_key text, device_name text)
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
    where user_id=auth.uid() and started<=now()-interval '15 minutes';
  return true;
end $$;

create or replace function public.active_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from bls_private.owner_devices d
      join bls_private.owners o on o.user_id=d.user_id
      join auth.users u on u.id=o.user_id
      join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
     where o.enabled and o.user_id=auth.uid() and o.session_key_hash is not null
       and o.login_email=lower(u.email) and o.login_email=lower(auth.jwt()->>'email')
       and u.email_confirmed_at is not null and nullif(u.phone,'') is null
       and (u.banned_until is null or u.banned_until<=now())
       and s.id=(auth.jwt()->>'session_id')::uuid
       and auth.jwt()->'amr' @> '[{"method":"password"}]'
       and d.started>now()-interval '15 minutes'
       and (s.not_after is null or s.not_after>now())
       and not exists(select from bls_private.revoked r where r.session_id=d.session_id)
  )
$$;

create function public.list_owner_devices()
returns table(sid uuid, started timestamptz, current_device boolean, device text)
language sql stable security definer set search_path='' as $$
  select d.session_id, d.started, d.session_id=(auth.jwt()->>'session_id')::uuid, d.device
    from bls_private.owner_devices d
    join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
   where (select public.active_owner()) and d.user_id=auth.uid()
     and d.started>now()-interval '15 minutes'
     and (s.not_after is null or s.not_after>now())
     and not exists(select from bls_private.revoked r where r.session_id=d.session_id)
   order by d.started desc
$$;

-- Keep end_session's existing ownership check tied to exactly the displayed devices.
create or replace function public.owner_sessions()
returns table(sid uuid,started timestamptz,current_device boolean)
language sql stable security definer set search_path='' as $$
  select sid,started,current_device from public.list_owner_devices()
$$;

revoke all on function public.register_owner_device(text,text), public.list_owner_devices(),
  public.owner_sessions(), public.active_owner(), public.end_session(uuid) from public,anon;
grant execute on function public.register_owner_device(text,text), public.list_owner_devices(),
  public.owner_sessions(), public.active_owner(), public.end_session(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
