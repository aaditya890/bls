#!/bin/bash
set -eu
# initdb refuses to start under this Mac's default locale.
export LC_ALL=C LANG=C
tmp=$(mktemp -d /private/tmp/bls-pg.XXXXXXXX)
initdb -D "$tmp/db" -A trust --no-locale >/dev/null
pg_ctl -D "$tmp/db" -o "-k $tmp -h ''" -l "$tmp/server.log" start
trap 'pg_ctl -D "$tmp/db" stop' EXIT
psql -h "$tmp" -d postgres -X -v ON_ERROR_STOP=1 <<'SQL'
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz,not_after timestamptz);
create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('session_id','00000000-0000-0000-0000-000000000002','aal',current_setting('test.aal')) $$;
\i supabase/001.sql
insert into auth.users values(auth.uid());
insert into bls_private.owners values(auth.uid(),true);
insert into auth.sessions values('00000000-0000-0000-0000-000000000002',auth.uid(),now(),null);
\i tests/appointments.sql
set role authenticated;
set test.aal='aal1';
do $$begin assert not public.active_owner(); end$$;
set test.aal='aal2';
do $$begin assert public.active_owner(); end$$;
reset role;
update auth.sessions set created_at=now()-interval '16 minutes';
do $$begin assert not public.active_owner(); end$$;
update auth.sessions set created_at=now();
update bls_private.owners set enabled=false;
do $$begin assert not public.active_owner(); end$$;
update bls_private.owners set enabled=true;
set role authenticated;
do $$begin assert public.end_session('00000000-0000-0000-0000-000000000002'); assert not public.active_owner(); end$$;
SQL
