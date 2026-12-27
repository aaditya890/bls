#!/bin/bash
# Apply every migration in order to a disposable PostgreSQL cluster and check
# the signed-in window, the device list, revocation, the owner's extra charges
# and what each staff permission opens. Nothing here reaches Supabase. Needs local PostgreSQL tools.
set -eu
export LC_ALL=C LANG=C
tmp=$(mktemp -d /private/tmp/bls-schema.XXXXXXXX)
initdb -D "$tmp/db" -A trust --no-locale >/dev/null
pg_ctl -D "$tmp/db" -o "-k $tmp -h ''" -l "$tmp/server.log" start >/dev/null
trap 'pg_ctl -D "$tmp/db" stop >/dev/null' EXIT
run() { psql -h "$tmp" -d postgres -X -q -v ON_ERROR_STOP=1 "$@"; }

# The platform pieces the schema leans on, with one signed-in owner device.
run <<'SQL'
create role anon;
create role authenticated;
create role service_role;
create schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create schema auth;
create table auth.users(instance_id uuid, id uuid primary key, aud text, role text, email text unique,
  encrypted_password text, email_confirmed_at timestamptz, confirmation_token text, recovery_token text,
  email_change_token_new text, email_change text, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
  created_at timestamptz, updated_at timestamptz, phone text, banned_until timestamptz,
  is_sso_user boolean not null default false, deleted_at timestamptz);
create table auth.identities(id uuid primary key default gen_random_uuid(), provider_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade, identity_data jsonb not null,
  provider text not null, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz,
  email text generated always as (lower(identity_data->>'email')) stored, unique(provider_id,provider));
create table auth.sessions(id uuid primary key, user_id uuid, created_at timestamptz,
  not_after timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$
  select jsonb_build_object('session_id','00000000-0000-0000-0000-000000000002',
    'aal','aal2','email','owner@example.test','amr','[{"method":"password"}]'::jsonb) $$;
grant usage on schema extensions, auth to anon, authenticated, service_role;
grant select on auth.users, auth.sessions to anon, authenticated, service_role;
SQL
for file in supabase/0*.sql supabase/2026*.sql; do run -f "$file" >/dev/null; done
run <<'SQL'
insert into auth.users(id,email,email_confirmed_at)
  values(auth.uid(),'owner@example.test',now());
insert into auth.sessions(id,user_id,created_at)
  values('00000000-0000-0000-0000-000000000002',auth.uid(),now());
insert into bls_private.owners(user_id,login_email,enabled,session_key_hash)
  values(auth.uid(),'owner@example.test',true,pg_catalog.sha256(convert_to('key','UTF8')));
insert into bls_private.owner_devices(session_id,user_id,started,device)
  values('00000000-0000-0000-0000-000000000002',auth.uid(),now(),'Chrome on Mac');
SQL

# A device stays signed in for twelve hours, in the gate and in the list alike.
check() {
  run -c "update bls_private.owner_devices set started=now()-interval '$1'"
  run -c "do \$\$begin
    assert (public.panel_access() is not null) = $2, 'panel_access at $1';
    assert (select count(*) from public.list_owner_devices()) = $3, 'device list at $1';
  end\$\$"
}
check '1 minute' true 1
check '16 minutes' true 1
check '11 hours 55 minutes' true 1
check '12 hours 1 minute' false 0

run -c "update bls_private.owner_devices set started=now()"
run -f tests/extra-charges.sql >/dev/null
run -f tests/payment-days.sql >/dev/null
run -f tests/close-due-visits.sql >/dev/null
run -f tests/guest-without-number.sql >/dev/null
run -f tests/staff-permissions.sql >/dev/null

# Removing a device ends its access at once, whatever the window says.
run -c "set role authenticated; select public.end_session('00000000-0000-0000-0000-000000000002')" >/dev/null
run -c "do \$\$begin
  assert public.panel_access() is null, 'revoked device still has access';
  assert (select count(*) from public.list_owner_devices()) = 0, 'revoked device still listed';
end\$\$"
echo "Passed the full migration run, the twelve-hour window, extra charges, the day each payment counts on, visits closing at their out time, guests without a number, every staff permission, staff logins and device revocation."
