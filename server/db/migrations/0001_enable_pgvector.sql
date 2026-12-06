-- 0001: turn on pgvector and add a tiny health-check function.
-- Run once in Supabase → SQL Editor. Tables come in Phase 2.

-- pgvector adds the `vector` column type and similarity search to Postgres.
-- Supabase recommends installing extensions in the `extensions` schema.
create extension if not exists vector with schema extensions;

-- Called by `npm run check:services` to prove the server can reach the
-- database and that pgvector is installed.
create or replace function public.lawable_health()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'pgvector', (select extversion from pg_catalog.pg_extension where extname = 'vector'),
    'postgres', current_setting('server_version')
  );
$$;

-- Only the server (secret key = service_role) may call it, not the public app key.
revoke execute on function public.lawable_health() from public, anon, authenticated;
grant execute on function public.lawable_health() to service_role;
