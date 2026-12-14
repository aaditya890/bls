begin;
create table public.services(
 slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 title text not null, description text not null, minutes integer not null check(minutes>0),
 price integer check(price>=0), published boolean not null default false
);
alter table public.services enable row level security;
revoke all on public.services from public, anon, authenticated;
grant select on public.services to anon,authenticated;
create policy visible on public.services for select using(published);
create schema bls_private;
revoke all on schema bls_private from public,anon,authenticated;
create table bls_private.owners(user_id uuid primary key references auth.users(id) on delete cascade, enabled boolean not null default true);
create table bls_private.revoked(session_id uuid primary key);
alter table bls_private.owners enable row level security;
alter table bls_private.revoked enable row level security;
create function public.active_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.sessions s join bls_private.owners o on s.user_id=o.user_id
 where o.enabled and o.user_id=auth.uid() and auth.jwt()->>'aal'='aal2'
 and s.id=(auth.jwt()->>'session_id')::uuid and s.created_at>now()-interval '15 minutes'
 and (s.not_after is null or s.not_after>now())
 and not exists(select from bls_private.revoked r where r.session_id=s.id))
$$;
create function public.owner_sessions() returns table(sid uuid,started timestamptz,current_device boolean) language sql stable security definer set search_path='' as $$
 select s.id,s.created_at,s.id=(auth.jwt()->>'session_id')::uuid from auth.sessions s
 where public.active_owner() and s.user_id=auth.uid() and s.created_at>now()-interval '15 minutes'
 and (s.not_after is null or s.not_after>now())
 and not exists(select from bls_private.revoked r where r.session_id=s.id)
 order by s.created_at desc
$$;
create function public.end_session(target uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.owner_sessions() where sid=target) then return false; end if;
 insert into bls_private.revoked values(target) on conflict do nothing;
 return true;
end $$;
revoke all on function public.active_owner(),public.owner_sessions(),public.end_session(uuid) from public,anon;
grant execute on function public.active_owner(),public.owner_sessions(),public.end_session(uuid) to authenticated;
commit;
