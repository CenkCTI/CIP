-- Additive, no rewrite of deployed journal tables. Capture exact saved revisions only.
-- The internal resolver is not directly executable by Data API roles.
create function public.structured_history_bundle_internal_v1(p uuid,k text,s uuid,r integer) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare m jsonb; e jsonb; t timestamptz; v uuid; n integer; bundle jsonb;
begin
 if r is null or r<1 or r>10000 or k not in ('SESSION','JUDGMENT') then
  raise exception 'INVALID_HISTORICAL_REVISION' using errcode='22023';end if;
 if k='SESSION' then
  if not exists(select 1 from public.structured_analysis_sessions where project_id=p and id=s and revision>=r) then
   raise exception 'HISTORY_NOT_FOUND' using errcode='42501';end if;
  select count(*),max(saved_at) filter(where revision=r) into n,t from public.structured_analysis_revisions
   where project_id=p and session_id=s and revision<=r;
  if n<>r or t is null or not exists(select 1 from public.structured_analysis_revisions
   where project_id=p and session_id=s and revision=1 and change->>'op'='CREATE') then
   raise exception 'INCOMPLETE_HISTORY' using errcode='22023';end if;
  if exists(select 1 from public.structured_analysis_revisions h where project_id=p and session_id=s and revision<=r and
   not coalesce(case when change->>'op' in ('CREATE','METADATA') then
    change->'session'->>'project_id'=p::text and change->'session'->>'id'=s::text and change->'session'->>'revision'=h.revision::text
    when change->>'op' in ('ENTRY','ARCHIVE') then
    change->'entry'->>'project_id'=p::text and change->'entry'->>'session_id'=s::text and change->'entry'->>'revision'=h.revision::text
     and change->'entry'->>'id' is not null and jsonb_typeof(change->'entry'->'data')='object'
    else false end,false)) then raise exception 'INCOMPLETE_HISTORY' using errcode='22023';end if;
  select (change->'session')-array['created_by','created_at'] into m from public.structured_analysis_revisions
   where project_id=p and session_id=s and revision<=r and change->>'op' in ('CREATE','METADATA') order by revision desc limit 1;
  select coalesce(jsonb_agg(x.entry order by x.entry->>'id'),'[]'::jsonb) into e from (
   select distinct on(change->'entry'->>'id') change->'entry' as entry from public.structured_analysis_revisions
   where project_id=p and session_id=s and revision<=r and change->>'op' in ('ENTRY','ARCHIVE')
   order by change->'entry'->>'id',revision desc limit 601
  ) x;
  if m is null or jsonb_array_length(e)>600 then raise exception 'HISTORY_LIMIT' using errcode='22023';end if;
  bundle:=jsonb_build_object('schemaVersion',1,'kind',k,'revision',r,'savedAt',t,'session',m||jsonb_build_object('revision',r,'updated_at',t),'entries',e);
 else
  select id,saved_at,to_jsonb(j)-array['request_id','input_hash','basis_hash','saved_by','supersedes_id'] into v,t,m
   from public.structured_judgment_revisions j where project_id=p and judgment_id=s and revision=r;
  if v is null then raise exception 'HISTORY_NOT_FOUND' using errcode='42501';end if;
  select coalesce(jsonb_agg(to_jsonb(b) order by b.role,b.record_id),'[]'::jsonb) into e from (
   select id,project_id,judgment_id,version_id,role,record_id,binding from public.structured_judgment_basis
   where project_id=p and judgment_id=s and version_id=v order by role,record_id limit 181
  ) b;
  if jsonb_array_length(e)>180 then raise exception 'HISTORY_LIMIT' using errcode='22023';end if;
  bundle:=jsonb_build_object('schemaVersion',1,'kind',k,'revision',r,'savedAt',t,'judgment',m,'basis',e);
 end if;
 if octet_length(bundle::text)>2097152 then raise exception 'HISTORY_SIZE_LIMIT' using errcode='22023';end if;
 return bundle||jsonb_build_object('token',encode(sha256(convert_to(bundle::text,'UTF8')),'hex'));
end
$$;
revoke all on function public.structured_history_bundle_internal_v1(uuid,text,uuid,integer) from public,anon,authenticated,service_role;

create function public.structured_history_read_v1(p uuid,k text,s uuid,r integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.projects where id=p and owner_id=auth.uid()) then
  raise exception 'NOT_FOUND' using errcode='42501';end if;
 return public.structured_history_bundle_internal_v1(p,k,s,r);
end
$$;
revoke all on function public.structured_history_read_v1(uuid,text,uuid,integer) from public,anon,authenticated;
grant execute on function public.structured_history_read_v1(uuid,text,uuid,integer) to authenticated;

create table public.structured_frozen_outputs (
 id uuid primary key,
 project_id uuid not null references public.projects(id) on delete cascade,
 source_kind text not null check(source_kind in ('SESSION','JUDGMENT')),
 session_id uuid,
 judgment_id uuid,
 source_revision integer not null check(source_revision between 1 and 10000),
 source_token text not null check(source_token~'^[0-9a-f]{64}$'),
 output_type text not null check(char_length(output_type) between 1 and 160),
 schema_version smallint not null check(schema_version=1),
 renderer_version smallint not null check(renderer_version=1),
 selection jsonb not null check(jsonb_typeof(selection)='object' and octet_length(selection::text)<=524288),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=524288),
 content_fingerprint text not null check(content_fingerprint~'^[0-9a-f]{64}$'),
 created_at timestamptz not null,
 created_by uuid not null,
 foreign key(project_id,session_id) references public.structured_analysis_sessions(project_id,id) on delete cascade,
 foreign key(project_id,judgment_id) references public.structured_judgments(project_id,id) on delete cascade,
 check((source_kind='SESSION' and session_id is not null and judgment_id is null) or (source_kind='JUDGMENT' and judgment_id is not null and session_id is null))
);
create index structured_frozen_project_session on public.structured_frozen_outputs(project_id,session_id,created_at desc,id);
create index structured_frozen_project_judgment on public.structured_frozen_outputs(project_id,judgment_id,created_at desc,id);
alter table public.structured_frozen_outputs enable row level security;
revoke all on public.structured_frozen_outputs from public,anon,authenticated,service_role;
grant select on public.structured_frozen_outputs to authenticated;
create policy owned_frozen_output on public.structured_frozen_outputs for select to authenticated using(public.project_is_owned(project_id));
-- Preserve project cascade erasure; no direct mutation or deletion while project exists.
create trigger structured_frozen_immutable before update or delete on public.structured_frozen_outputs
 for each row execute function public.protect_assertion_credibility_review_history();

-- Only trusted server code can call this writer. Browser sends configuration, never payload.
-- Re-resolve the exact immutable source inside this transaction and compare its token.
create function public.structured_frozen_commit_v1(p uuid,a uuid,k text,s uuid,r integer,token text,packet jsonb,selection jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare b jsonb; oid uuid; stamp timestamptz; method text; fingerprint text; existing public.structured_frozen_outputs%rowtype;
begin
 if a is null or not exists(select 1 from public.projects where id=p and owner_id=a) then raise exception 'NOT_FOUND' using errcode='42501';end if;
 b:=public.structured_history_bundle_internal_v1(p,k,s,r);
 if b->>'token' is distinct from token then raise exception 'SOURCE_CHANGED' using errcode='40001';end if;
 method:=case when k='SESSION' then b->'session'->>'method' else 'JUDGMENT' end;
 if jsonb_typeof(packet) is distinct from 'object' or octet_length(packet::text)>524288
  or not coalesce(packet->>'contract'='citem.analytical-output.v1' and packet->>'schemaVersion'='1' and packet->>'captureMode'='FROZEN'
  and packet->'source'->>'method'=method and packet->'source'->>'revision'=r::text
  and packet->>'type' is not null and char_length(packet->>'type') between 1 and 160
  and jsonb_typeof(packet->'rows')='array' and jsonb_array_length(packet->'rows') between 1 and 4,false)
 then raise exception 'INVALID_OUTPUT' using errcode='22023';end if;
 oid:=(packet->>'outputId')::uuid;stamp:=(packet->>'createdAt')::timestamptz;
 if oid is null or stamp is null or stamp>clock_timestamp()+interval '5 minutes' then raise exception 'INVALID_OUTPUT' using errcode='22023';end if;
 if jsonb_typeof(selection) is distinct from 'object' or octet_length(selection::text)>524288
  or not coalesce(jsonb_typeof(selection->'included')='array' and jsonb_typeof(selection->'excluded')='array'
   and jsonb_array_length(selection->'included')=jsonb_array_length(packet->'rows')
   and jsonb_array_length(selection->'included')+jsonb_array_length(selection->'excluded')=(packet->>'population')::integer,false)
  then raise exception 'INVALID_SELECTION' using errcode='22023';end if;
 fingerprint:=encode(sha256(convert_to(packet::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p::text||':frozen:'||oid::text,0));
 select * into existing from public.structured_frozen_outputs where id=oid;
 if found then
  if existing.project_id=p and existing.source_token=token and existing.content_fingerprint=fingerprint and existing.selection=selection and existing.created_by=a then return oid;end if;
  raise exception 'OUTPUT_ID_CONFLICT' using errcode='40001';
 end if;
 insert into public.structured_frozen_outputs(id,project_id,source_kind,session_id,judgment_id,source_revision,source_token,output_type,schema_version,renderer_version,selection,payload,content_fingerprint,created_at,created_by)
 values(oid,p,k,case when k='SESSION' then s end,case when k='JUDGMENT' then s end,r,token,packet->>'type',1,1,selection,packet,fingerprint,stamp,a);
 return oid;
end
$$;
revoke all on function public.structured_frozen_commit_v1(uuid,uuid,text,uuid,integer,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.structured_frozen_commit_v1(uuid,uuid,text,uuid,integer,text,jsonb,jsonb) to service_role;

-- Freshness is intentionally separate from the immutable payload. Historical state
-- is never rebuilt with these current bindings. Compare full saved source scope.
create function public.structured_frozen_freshness_v1(p uuid,o uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare f public.structured_frozen_outputs%rowtype; b jsonb; e jsonb; live jsonb; pinned jsonb; latest integer; review boolean; missing integer:=0; changed integer:=0; target uuid; rr integer; v uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.projects where id=p and owner_id=auth.uid()) then raise exception 'NOT_FOUND' using errcode='42501';end if;
 select * into f from public.structured_frozen_outputs where project_id=p and id=o;
 if not found then raise exception 'NOT_FOUND' using errcode='42501';end if;
 b:=public.structured_history_bundle_internal_v1(p,f.source_kind,coalesce(f.session_id,f.judgment_id),f.source_revision);
 if f.source_kind='SESSION' then
  select revision,review_required into latest,review from public.structured_analysis_directory_v1 where project_id=p and id=f.session_id;
  for e in select value from jsonb_array_elements(b->'entries') where not (value->>'archived')::boolean loop
   if e->>'kind' in ('MATERIAL','FEEDBACK') then
    pinned:=e->'data'->'basis';live:=public.structured_material_v1(p,e->'data'->>'type',(e->'data'->>'recordId')::uuid);
    if live is null or live->>'availability' is distinct from 'AVAILABLE' then missing:=missing+1;
    elsif pinned is distinct from live then changed:=changed+1;end if;
   elsif e->>'kind'='RELATION' then
    select revision into rr from public.structured_analysis_sessions where project_id=p and id=(e->'data'->>'sessionId')::uuid;
    if rr is null then missing:=missing+1;elsif rr::text is distinct from e->'data'->>'targetRevision' then changed:=changed+1;end if;
   end if;
   if e->'data'->>'hypothesisId' is not null and e->'data'->>'hypothesisVersion' is not null then
    target:=(e->'data'->>'hypothesisId')::uuid;
    select id into v from public.analytic_hypothesis_current_v1 where project_id=p and hypothesis_id=target;
    if v is null then missing:=missing+1;elsif v::text is distinct from e->'data'->>'hypothesisVersion' then changed:=changed+1;end if;
   end if;
   if e->'data'->>'assumptionId' is not null and e->'data'->>'assumptionRevision' is not null then
    select revision into rr from public.structured_analysis_entries where project_id=p and id=(e->'data'->>'assumptionId')::uuid and kind='ASSUMPTION' and not archived;
    if rr is null then missing:=missing+1;elsif rr::text is distinct from e->'data'->>'assumptionRevision' then changed:=changed+1;end if;
   end if;
  end loop;
 else
  select revision,review_required into latest,review from public.structured_judgment_current_v1 where project_id=p and judgment_id=f.judgment_id;
  for e in select value from jsonb_array_elements(b->'basis') loop
   live:=public.structured_judgment_live_v1(p,e->>'role',(e->>'record_id')::uuid);
   if live is null then missing:=missing+1;elsif live is distinct from e->'binding' then changed:=changed+1;end if;
  end loop;
 end if;
 return jsonb_build_object('latestRevision',latest,'historical',latest>f.source_revision,'reviewRequired',coalesce(review,false) or changed>0 or missing>0,'changedDependencies',changed,'unavailableDependencies',missing,'scope','Full saved source, captured material/relation/hypothesis/assumption or judgment basis plus current canonical review flag; not exhaustive historical dependency reconstruction.');
end
$$;
revoke all on function public.structured_frozen_freshness_v1(uuid,uuid) from public,anon,authenticated;
grant execute on function public.structured_frozen_freshness_v1(uuid,uuid) to authenticated;
