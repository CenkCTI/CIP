#!/usr/bin/env bash
set -euo pipefail
command -v psql >/dev/null || { echo 'PostgreSQL psql is required' >&2; exit 2; }
command -v createdb >/dev/null || { echo 'PostgreSQL createdb required' >&2; exit 2; }
major="$(psql --version | grep -oE '[0-9]+' | head -1)"
(( major >= 16 )) || { echo 'PostgreSQL 16+ required' >&2; exit 2; }
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="citem_fusion_workspace_$$"
if [[ "$(id -un)" == "root" ]] && command -v runuser >/dev/null; then
  PSQL=(runuser -u postgres -- psql)
  CREATEDB=(runuser -u postgres -- createdb)
  DROPDB=(runuser -u postgres -- dropdb)
else
  PSQL=(psql)
  CREATEDB=(createdb)
  DROPDB=(dropdb)
fi
cleanup(){ "${DROPDB[@]}" --if-exists "$DB" >/dev/null 2>&1 || :; }
trap cleanup EXIT
"${CREATEDB[@]}" "$DB"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" <<'SQL'
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
create schema extensions;
create extension if not exists pgcrypto with schema extensions;
create schema auth;
-- Supabase grants authenticated schema usage for auth.uid(); mirror that in the isolated fixture.
grant usage on schema auth to authenticated;
create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text,name text,owner uuid);
create function storage.foldername(name text) returns text[] language sql immutable as $$
 select case when array_length(string_to_array(name,'/'),1)<=1 then '{}'::text[]
 else (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] end $$;
create function storage.filename(name text) returns text language sql immutable as $$
 select (string_to_array(name,'/'))[array_length(string_to_array(name,'/'),1)] $$;
SQL
# Each migration is applied once in its canonical dependency order, without feature-skipping
# or fabricated success. ON_ERROR_STOP aborts immediately if any DDL fails.
migration_files(){
  local file deferred=""
  while IFS= read -r file; do
    if [[ "${CITEM_TEST_084_AFTER_085:-0}" == 1 && "$(basename "$file")" == 202611130084_* ]]; then
      deferred="$file"
      continue
    fi
    printf '%s\n' "$file"
    if [[ -n "$deferred" && "$(basename "$file")" == 202611270085_* ]]; then
      printf '%s\n' "$deferred"
      deferred=""
    fi
  done < <(find "$ROOT/supabase/migrations" -maxdepth 1 -name '*.sql' | LC_ALL=C sort)
  [[ -z "$deferred" ]]
}
migration_order="$(migration_files)"
while IFS= read -r file; do
  if [[ "$(basename "$file")" == 202611130081_* ]]; then
    # Mirror Data API grants before the quality review migrations apply their
    # explicit read-only policies. Never overwrite review table grants.
    "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -c \
      "grant usage on schema public to authenticated; grant select, insert, update, delete on all tables in schema public to authenticated;" >/dev/null
  fi
  echo "APPLY $(basename "$file")"
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$file" >/dev/null
done <<< "$migration_order"
echo "PASS: Complete CİTEM migration chain"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/fusion-postgres-acceptance.sql"
echo "PASS: Fusion owner isolation, RLS, links, audit and integrity"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/annotation-credibility-postgres.sql"
echo "PASS: Annotation credibility and Collection/Fusion read models"
if [[ -f "$ROOT/tests/structured-analysis-postgres.sql" ]]; then
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/structured-analysis-postgres.sql"
fi
if [[ -f "$ROOT/tests/structured-analysis-integration.sql" ]]; then
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/structured-analysis-integration.sql"
fi
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview5-acceptance.sql"
echo "PASS: PREVIEW-5 full-schema report workflow and two-owner isolation"
