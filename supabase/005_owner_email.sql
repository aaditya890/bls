-- Password + email code. Neither standalone Supabase session may access CRM rows.
begin;

alter table bls_private.owners
  add column login_email text,
  alter column enabled set default false;

-- Bind the address once, never follow later edits to the account email.
update bls_private.owners o set login_email = lower(u.email)
  from auth.users u where u.id = o.user_id and u.email_confirmed_at is not null;

create table bls_private.owner_logins (
  challenge uuid primary key default gen_random_uuid(),
  user_id uuid not null references bls_private.owners(user_id) on delete cascade,
  login_email text not null,
  password_session uuid not null unique,
  issued_at timestamptz not null default now(),
  email_session uuid unique,
  check (email_session is null or password_session <> email_session)
);
create index owner_logins_expiry on bls_private.owner_logins (user_id, issued_at);
alter table bls_private.owner_logins enable row level security;
revoke all on bls_private.owner_logins from public, anon, authenticated;

-- Only a fresh password session can issue a ticket. The server closes that
-- session immediately. The browser keeps just the ticket in an HttpOnly cookie.
create function public.start_owner_login() returns uuid
language plpgsql security definer set search_path='' as $$
declare
  result uuid;
begin
  if (auth.jwt()->'amr' @> '[{"method":"password"}]') is not true then
    return null;
  end if;
  delete from bls_private.owner_logins
    where user_id=auth.uid() and issued_at < now()-interval '21 minutes';
  insert into bls_private.owner_logins(user_id,login_email,password_session)
    select o.user_id,o.login_email,s.id
    from bls_private.owners o
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.user_id=u.id
    where o.enabled and o.user_id=auth.uid()
      and u.email_confirmed_at is not null and o.login_email=lower(u.email)
      and nullif(u.phone,'') is null
      and o.login_email=lower(auth.jwt()->>'email')
      and s.id=(auth.jwt()->>'session_id')::uuid
      and s.created_at > now()-interval '1 minute'
      and (s.not_after is null or s.not_after>now())
      and not exists(select from bls_private.revoked r where r.session_id=s.id)
    on conflict (password_session) do nothing
    returning challenge into result;
  return result;
end $$;

-- Never grant access based on aal1 alone. Require the OTP session that consumed
-- the password ticket, the original email, owner membership and a live session.
create or replace function public.active_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select from bls_private.owner_logins l
    join bls_private.owners o on o.user_id=l.user_id and o.login_email=l.login_email
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.id=l.email_session and s.user_id=o.user_id
    where o.enabled and o.user_id=auth.uid()
      and u.email_confirmed_at is not null and lower(u.email)=l.login_email
      and nullif(u.phone,'') is null
      and l.login_email=lower(auth.jwt()->>'email')
      and auth.jwt()->'amr' @> '[{"method":"otp"}]'
      and s.id=(auth.jwt()->>'session_id')::uuid
      and s.created_at > now()-interval '15 minutes'
      and (s.not_after is null or s.not_after>now())
      and not exists(select from bls_private.revoked r where r.session_id=s.id)
  )
$$;

create function public.finish_owner_login(ticket uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if (auth.jwt()->'amr' @> '[{"method":"otp"}]') is not true then
    return false;
  end if;
  update bls_private.owner_logins l set email_session=s.id
    from auth.sessions s
    join auth.users u on u.id=s.user_id
    join bls_private.owners o on o.user_id=u.id
    where l.challenge=ticket and l.email_session is null
      and l.issued_at > now()-interval '5 minutes'
      and s.created_at>=l.issued_at and (s.not_after is null or s.not_after>now())
      and o.enabled and o.user_id=auth.uid() and o.user_id=l.user_id
      and u.email_confirmed_at is not null and lower(u.email)=l.login_email
      and nullif(u.phone,'') is null
      and l.login_email=o.login_email and l.login_email=lower(auth.jwt()->>'email')
      and s.id=(auth.jwt()->>'session_id')::uuid
      and not exists(select from bls_private.revoked r where r.session_id=s.id);
  if not found then return false; end if;
  return public.active_owner();
exception when unique_violation then return false;
end $$;

create or replace function public.owner_sessions()
returns table(sid uuid,started timestamptz,current_device boolean)
language sql stable security definer set search_path='' as $$
  select s.id,s.created_at,s.id=(auth.jwt()->>'session_id')::uuid
    from auth.sessions s
    join bls_private.owner_logins l on l.email_session=s.id and l.user_id=s.user_id
    where public.active_owner() and s.user_id=auth.uid()
      and s.created_at>now()-interval '15 minutes'
      and (s.not_after is null or s.not_after>now())
      and not exists(select from bls_private.revoked r where r.session_id=s.id)
    order by s.created_at desc
$$;

revoke all on function public.start_owner_login(),public.finish_owner_login(uuid)
  from public,anon,authenticated;
grant execute on function public.start_owner_login(),public.finish_owner_login(uuid)
  to authenticated;

notify pgrst, 'reload schema';
commit;
