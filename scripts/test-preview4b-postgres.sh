#!/usr/bin/env bash
set -euo pipefail
command -v psql >/dev/null || { echo 'PostgreSQL psql is required' >&2; exit 2; }
command -v createdb >/dev/null || { echo 'PostgreSQL createdb required' >&2; exit 2; }
major="$(psql --version | grep -oE '[0-9]+' | head -1)"
(( major >= 16 )) || { echo 'PostgreSQL 16+ required' >&2; exit 2; }
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="citem_preview4b_$$"
MODE="${1:-fresh}"
[[ "$MODE" == fresh || "$MODE" == upgrade ]] || exit 2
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

# Exercise the real chain, not a stand-in schema. Upgrade mode installs legacy
# rows immediately before 093/094; fresh mode applies the entire chain first.
while IFS= read -r file; do
  if [[ "$(basename "$file")" == 202611130081_* ]]; then
    "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -c "grant usage on schema public to authenticated; grant select, insert, update, delete on all tables in schema public to authenticated;" >/dev/null
  fi
  if [[ "$MODE" == upgrade && "$(basename "$file")" == 202612020093_* ]]; then
    "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4b-postgres-fixture.sql"
  fi
  if [[ "$MODE" == upgrade && "$(basename "$file")" == 202612040101_* ]]; then
    "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31j-preupgrade.sql"
  fi
  echo "APPLY $(basename "$file")"
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$file" >/dev/null
done < <(find "$ROOT/supabase/migrations" -maxdepth 1 -name '*.sql' | LC_ALL=C sort)
if [[ "$MODE" == fresh ]]; then
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4b-postgres-fixture.sql"
fi
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4b-postgres-acceptance.sql"
# Two real concurrent calls on separate annotations compete for one new target.
run_mapping() {
  local n="$1"
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" <<SQL
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
select public.map_annotation_attack_v1('b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','b5000000-0000-4000-8000-00000000000$n','T1021','20.1','ANALYST_MAPPED','HYPOTHETICAL','Synthetic concurrent mapping rationale.','Synthetic passage $n');
SQL
}
run_mapping 5 & first=$!
run_mapping 6 & second=$!
wait "$first"
wait "$second"
# Two concurrent duplicate submissions on the same annotation.
run_mapping 5 & first=$!
run_mapping 5 & second=$!
wait "$first"
wait "$second"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" <<'SQL'
do $$ begin
 if (select count(*) from public.mitre_techniques where project_id='b2000000-0000-4000-8000-000000000001' and technique_id='T1021')<>1 then raise exception 'concurrent technique duplicate';end if;
 if (select count(*) from public.source_annotation_outputs where project_id='b2000000-0000-4000-8000-000000000001' and normalized_value='T1021')<>2 then raise exception 'concurrent mapping duplicate or missing';end if;
end $$;
SQL
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4c-fusion-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4d-behavior-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4e-structured-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4f-profiles-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview4g-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31e-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31f-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31g-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31h-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31j-postgres-acceptance.sql"
# Recreate the immutable 088 snapshot implementation under a test-only name.
sed -n '/^create function public.structured_qic_snapshot_v1(/,/^\$\$;/p' "$ROOT/supabase/migrations/202612020088_structured_qic.sql" \
  | sed 's/create function public.structured_qic_snapshot_v1(/create function public.test_qic_legacy_snapshot_v1(/' \
  | "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31d-postgres-acceptance.sql"
if [[ "${PREVIEW31K_INTEGRATION:-0}" == 1 ]]; then
  [[ "${PGHOST:-}" == 127.0.0.1 ]] || { echo "3.1K integrated acceptance requires isolated local PostgreSQL" >&2; exit 2; }
  "${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview31k-integrated-fixture.sql"
  (cd "$ROOT" && PREVIEW31K_TEST_DB="$DB" PREVIEW31K_ARTIFACT_DIR="${PREVIEW31K_ARTIFACT_DIR:-$ROOT/test-results/preview31k}/$MODE" npx vitest run tests/preview31k-postgres-integration.test.ts)
fi
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33a-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33b-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33c-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33d-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33e-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33f-postgres-acceptance.sql"
"${PSQL[@]}" -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/tests/preview33g-postgres-acceptance.sql"
echo "PASS: PREVIEW-3.3G/3.3F/3.3E/3.3D/3.3C/3.3B/3.3A and PREVIEW-4B/4C/4D/4E/4F/4G/3.1D/3.1E/3.1F/3.1G/3.1H/3.1J $MODE migrations, provenance, Fusion, assessments, SAT dependencies and RLS"
