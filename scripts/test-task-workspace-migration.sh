#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="citem_task_workspace_$$"
trap 'dropdb --if-exists "$DB"' EXIT
createdb "$DB"
psql -v ON_ERROR_STOP=1 -d "$DB" <<'SQL'
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
create type public.task_status as enum ('TODO','IN_PROGRESS','COMPLETED');
create table public.projects(id uuid primary key,owner_id uuid not null);
create function public.project_is_owned(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.projects where id=pid and owner_id=nullif(current_setting('request.jwt.claim.sub',true),'')::uuid) $$;
create table public.project_tasks(id uuid not null,project_id uuid not null,status public.task_status default 'TODO',primary key(project_id,id));
create table public.research_notes(id uuid not null,project_id uuid not null,primary key(project_id,id));
create table public.sources(like public.research_notes including all);
create table public.evidence(like public.research_notes including all);
create table public.investigation_questions(like public.research_notes including all);
create table public.collection_requirements(like public.research_notes including all);
insert into public.projects values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002');
insert into public.project_tasks(id,project_id) values ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
insert into public.research_notes values ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
SQL
psql -v ON_ERROR_STOP=1 -d "$DB" -f "$ROOT/supabase/migrations/20261228000400_task_workspace.sql"
psql -v ON_ERROR_STOP=1 -d "$DB" <<'SQL'
update public.project_tasks set status='IN_REVIEW',outcome='NOT_FOUND' where id='30000000-0000-4000-8000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
insert into public.project_task_links(project_id,task_id,note_id) values ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001');
do $$ begin
  begin
    insert into public.project_task_links(project_id,task_id,note_id) values ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002');
    raise exception 'cross-project link accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.project_task_links(project_id,task_id,note_id) values ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001');
    raise exception 'duplicate link accepted';
  exception when unique_violation then null; end;
  begin
    insert into public.project_task_links(project_id,task_id,note_id) values ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',null);
    raise exception 'empty link accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $$ begin
  if exists(select 1 from public.project_task_links) then raise exception 'cross-owner read'; end if;
  delete from public.project_task_links;
  begin
    insert into public.project_task_links(project_id,task_id,note_id) values ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001');
    raise exception 'cross-owner write';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.project_task_links)<>1 then raise exception 'cross-owner delete'; end if;
end $$;
delete from public.research_notes where id='40000000-0000-4000-8000-000000000001';
do $$ begin
  if exists(select 1 from public.project_task_links) then raise exception 'dangling note link'; end if;
end $$;
SQL
