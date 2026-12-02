create table public.structured_analysis_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  method text not null check (method in ('SB','KAC','QIC','ACH','ISC')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  question text not null check (char_length(btrim(question)) between 5 and 2000),
  question_id uuid,
  objective text not null check (char_length(objective) <= 2000),
  scope text not null check (char_length(scope) <= 3000),
  limitations text not null default '' check (char_length(limitations) <= 3000),
  status text not null default 'DRAFT' check (status in ('DRAFT','IN_PROGRESS','COMPLETED','ARCHIVED')),
  review_on date,
  schema_version smallint not null default 1,
  revision integer not null check (revision > 0),
  created_by uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique(project_id,id)
);
create index structured_sessions_project_updated on public.structured_analysis_sessions(project_id,updated_at desc,id);
create table public.structured_analysis_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  session_id uuid not null,
  kind text not null,
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=32768),
  archived boolean not null default false,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default clock_timestamp(),
  foreign key(project_id,session_id) references public.structured_analysis_sessions(project_id,id) on delete cascade
);
create index structured_entries_session on public.structured_analysis_entries(project_id,session_id,kind,id);
create unique index structured_unique_material on public.structured_analysis_entries(
  session_id,(data->>'type'),(data->>'recordId')) where kind='MATERIAL' and not archived;
create table public.structured_analysis_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  session_id uuid not null,
  revision integer not null check (revision > 0),
  request_id uuid not null,
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  actor uuid not null,
  saved_at timestamptz not null default clock_timestamp(),
  change jsonb not null check (jsonb_typeof(change)='object' and octet_length(change::text)<=65536),
  foreign key(project_id,session_id) references public.structured_analysis_sessions(project_id,id) on delete cascade,
  unique(project_id,session_id,revision),
  unique(project_id,request_id)
);
create trigger structured_history_immutable before update or delete on public.structured_analysis_revisions
  for each row execute function public.protect_assertion_credibility_review_history();

do $$
declare table_name text;
begin
  foreach table_name in array array['structured_analysis_sessions','structured_analysis_entries','structured_analysis_revisions'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy owned_analysis on public.%I for select to authenticated using (public.project_is_owned(project_id))', table_name);
  end loop;
end
$$;

-- Security-invoker resolver used both by owned reads and by the validated writer.
-- Only bounded identity and version context are returned.
create function public.structured_material_v1(p_project uuid,p_type text,p_id uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare table_name text; label_field text; row_data jsonb; v_source uuid; v_annotation uuid;
  source_context jsonb; annotation_context jsonb; assertion_context jsonb; lineage jsonb; result jsonb;
begin
  case p_type
    when 'SOURCE' then table_name:='sources'; label_field:='title';
    when 'ANNOTATION' then table_name:='source_annotations'; label_field:=null;
    when 'SOURCE_CLAIM' then table_name:='source_claims'; label_field:=null;
    when 'SOURCE_CLAIM_ASSERTION' then table_name:='source_claim_assertions'; label_field:='stance';
    when 'EVIDENCE' then table_name:='evidence'; label_field:='title';
    when 'TIMELINE_EVENT' then table_name:='timeline_events'; label_field:='event_name';
    when 'INDICATOR' then table_name:='indicators'; label_field:='value';
    when 'ACTOR' then table_name:='threat_actors'; label_field:='name';
    when 'CAMPAIGN' then table_name:='campaigns'; label_field:='name';
    when 'MALWARE' then table_name:='malware'; label_field:='name';
    when 'CVE' then table_name:='cves'; label_field:='cve_id';
    when 'MITRE' then table_name:='mitre_techniques'; label_field:='technique_id';
    when 'INFRASTRUCTURE_CLUSTER' then table_name:='infrastructure_clusters'; label_field:='name';
    when 'RESEARCH_NOTE' then table_name:='research_notes'; label_field:='title';
    when 'INFORMATION_GAP' then table_name:='investigation_information_gaps'; label_field:=null;
    when 'COLLECTION_REQUIREMENT' then table_name:='collection_requirements'; label_field:=null;
    else return null;
  end case;
  execute format('select to_jsonb(t) from public.%I t where project_id=$1 and id=$2',table_name)
    into row_data using p_project,p_id;
  if row_data is null then return null; end if;
  if p_type='SOURCE' then v_source:=p_id;
  elsif p_type='ANNOTATION' then v_annotation:=p_id;
  elsif p_type='SOURCE_CLAIM_ASSERTION' then v_annotation:=(row_data->>'source_annotation_id')::uuid;
  end if;
  if v_annotation is not null then
    select jsonb_build_object('id',q.annotation_id,'reviewId',q.review_id,'grade',q.credibility,
      'stale',q.stale,'status',q.subject_status,'token',q.provenance),q.source_id
    into annotation_context,v_source
    from public.annotation_credibility_current_v1 q where q.project_id=p_project and q.annotation_id=v_annotation;
  end if;
  if v_source is not null then
    select jsonb_build_object('id',s.id,'title',left(s.title,160),'archived',s.archived_at is not null,
       'token',s.updated_at,'reviewId',r.id,'grade',r.rating,
       'stale',r.id is not null and r.source_updated_at is distinct from s.updated_at)
    into source_context from public.sources s
    left join lateral (select * from public.source_reliability_reviews r
      where r.project_id=p_project and r.source_id=v_source order by revision desc limit 1) r on true
    where s.project_id=p_project and s.id=v_source;
  end if;
  if p_type='SOURCE_CLAIM_ASSERTION' then
    select jsonb_build_object('id',p_id,'claimId',row_data->>'source_claim_id','stance',row_data->>'stance',
       'reviewId',r.id,'grade',r.credibility,'stale',q.stale)
    into assertion_context
    from (select 1) anchor left join public.collection_assertion_quality_v1 q
      on q.project_id=p_project and q.assertion_id=p_id
    left join public.assertion_credibility_reviews r on r.id=q.review_id;
    select coalesce(jsonb_agg(jsonb_build_array(l.id,l.relation) order by l.id),'[]'::jsonb) into lineage from (
      select id,relation from public.assertion_lineage_current_v1 where project_id=p_project
        and (from_assertion_id=p_id or to_assertion_id=p_id) order by id limit 101
    ) l;
  end if;
  result:=jsonb_build_object('type',p_type,'id',p_id,'label',left(coalesce(row_data->>label_field,replace(p_type,'_',' ')),160),
    'version',coalesce(row_data->>'updated_at',row_data->>'created_at'),'status',row_data->>'status',
    'availability',case when row_data->>'archived_at' is not null or source_context->>'archived'='true' then 'ARCHIVED' when annotation_context->>'status'='UNAVAILABLE' then 'UNAVAILABLE' else 'AVAILABLE' end,
    'source',source_context,'annotation',annotation_context,'assertion',assertion_context,
    'lineage',case when jsonb_array_length(lineage)<=100 then lineage else null end);
  return result;
end
$$;
revoke all on function public.structured_material_v1(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.structured_material_v1(uuid,text,uuid) to authenticated;

-- Utility validators also constrain authenticated callers invoking RPC directly.
create function public.structured_text_v1(d jsonb,k text,n integer,m integer) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(d->k)='string' and char_length(btrim(d->>k))>=n and char_length(d->>k)<=m,false)
$$;
create function public.structured_keys_v1(d jsonb,keys text[]) returns boolean
language sql immutable set search_path='' as $$
  select jsonb_typeof(d)='object' and d-keys='{}'::jsonb and d ?& keys
$$;
create function public.structured_ids_v1(p uuid,s uuid,d jsonb,kinds text[]) returns boolean
language plpgsql stable set search_path='' as $$
begin
  if jsonb_typeof(d) is distinct from 'array' or jsonb_array_length(d)>100 then return false; end if;
  return not exists(select 1 from jsonb_array_elements_text(d) x(id)
    where not exists(select 1 from public.structured_analysis_entries e
      where e.project_id=p and e.session_id=s and e.id::text=x.id and e.kind=any(kinds) and not e.archived));
end
$$;
create function public.structured_method_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare handler text; result jsonb;
begin
  handler:=case m when 'SB' then 'structured_sb_kac_entry_v1' when 'KAC' then 'structured_sb_kac_entry_v1'
    when 'QIC' then 'structured_qic_entry_v1' when 'ACH' then 'structured_ach_entry_v1'
    when 'ISC' then 'structured_isc_entry_v1' end;
  if handler is null or to_regprocedure('public.'||handler||'(uuid,uuid,text,text,jsonb,jsonb)') is null then
    raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
  end if;
  execute format('select public.%I($1,$2,$3,$4,$5,$6)',handler) into result using p,s,m,k,d,old_data;
  return result;
end
$$;

create function public.structured_save_v1(p_project uuid,p_session uuid,p_expected integer,p_request uuid,p_change jsonb)
returns table(session_id uuid,revision integer,entry_id uuid,replayed boolean)
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid();
  s public.structured_analysis_sessions%rowtype;
  e public.structured_analysis_entries%rowtype;
  previous public.structured_analysis_revisions%rowtype;
  op text:=p_change->>'op'; k text:=p_change->>'kind'; d jsonb:=p_change->'data';
  eid uuid; target uuid; q uuid; current_material jsonb; change jsonb; hash text; linked uuid;
begin
  if actor is null or not exists(select 1 from public.projects where id=p_project and owner_id=actor)
    then raise exception 'NOT_FOUND' using errcode='42501'; end if;
  if p_request is null or jsonb_typeof(p_change) is distinct from 'object' or octet_length(p_change::text)>24000
    or p_change-array['op','kind','entryId','data'] <> '{}'::jsonb
    or op is null or op not in ('CREATE','METADATA','ENTRY','ARCHIVE')
    then raise exception 'INVALID_CHANGE' using errcode='22023'; end if;
  hash:=encode(sha256(convert_to(jsonb_build_array(actor,p_session,p_expected,p_change)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p_project::text||':analysis:'||p_request::text,0));
  select * into previous from public.structured_analysis_revisions r where r.project_id=p_project and r.request_id=p_request;
  if found then
    if previous.input_hash<>hash then raise exception 'REQUEST_REUSED' using errcode='40001'; end if;
    return query select previous.session_id,previous.revision,(previous.change->'entry'->>'id')::uuid,true;
    return;
  end if;
  if op='CREATE' then
    if p_session is not null or p_expected is not null then raise exception 'INVALID_CREATION' using errcode='22023'; end if;
  else
    select * into s from public.structured_analysis_sessions x where x.project_id=p_project and x.id=p_session for update;
    if not found then raise exception 'NOT_FOUND' using errcode='42501'; end if;
    if s.revision is distinct from p_expected then raise exception 'EDIT_CONFLICT' using errcode='40001'; end if;
    if s.status='ARCHIVED' and (op<>'METADATA' or d->>'status' not in ('IN_PROGRESS','ARCHIVED'))
      then raise exception 'ARCHIVED_SESSION' using errcode='40001'; end if;
  end if;

  if op in ('CREATE','METADATA') then
    if not coalesce(public.structured_keys_v1(d,array['method','title','question','questionId','objective','scope','limitations','status','reviewOn']),false)
      or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'question',5,2000)
      or not public.structured_text_v1(d,'objective',0,2000) or not public.structured_text_v1(d,'scope',0,3000)
      or not public.structured_text_v1(d,'limitations',0,3000)
      or d->>'status' is null or d->>'method' is null
      then raise exception 'INVALID_METADATA' using errcode='22023'; end if;
    q:=(d->>'questionId')::uuid;
    if q is not null and not exists(select 1 from public.investigation_questions where project_id=p_project and id=q)
      then raise exception 'INVALID_QUESTION' using errcode='42501'; end if;
    if op='CREATE' then
      if d->>'status'<>'DRAFT' then raise exception 'NEW_SESSION_DRAFT' using errcode='22023'; end if;
      insert into public.structured_analysis_sessions(project_id,method,title,question,question_id,objective,scope,limitations,review_on,revision,created_by)
      values(p_project,d->>'method',d->>'title',d->>'question',q,d->>'objective',d->>'scope',d->>'limitations',(d->>'reviewOn')::date,1,actor)
      returning * into s;
    else
      if d->>'method'<>s.method then raise exception 'METHOD_IMMUTABLE' using errcode='22023'; end if;
      update public.structured_analysis_sessions x set title=d->>'title',question=d->>'question',question_id=q,
        objective=d->>'objective',scope=d->>'scope',limitations=d->>'limitations',status=d->>'status',
        review_on=(d->>'reviewOn')::date,revision=s.revision+1,updated_at=clock_timestamp()
      where x.id=s.id returning * into s;
    end if;
    change:=jsonb_build_object('op',op,'session',to_jsonb(s));
  else
    eid:=(p_change->>'entryId')::uuid;
    if eid is not null then
      select * into e from public.structured_analysis_entries x
        where x.project_id=p_project and x.session_id=s.id and x.id=eid and not x.archived;
      if not found then raise exception 'ENTRY_NOT_FOUND' using errcode='42501'; end if;
      if k is distinct from e.kind then raise exception 'ENTRY_KIND_IMMUTABLE' using errcode='22023'; end if;
    elsif (select count(*) from public.structured_analysis_entries x where x.session_id=s.id)>=600 then
      raise exception 'SESSION_ENTRY_LIMIT' using errcode='22023';
    end if;
    if op='ARCHIVE' then
      if e.id is null or k='OBSERVATION' then raise exception 'INVALID_ARCHIVE' using errcode='22023'; end if;
      update public.structured_analysis_entries x set archived=true,revision=s.revision+1,updated_at=clock_timestamp()
        where x.id=e.id returning * into e;
    else
      case k
        when 'MATERIAL' then
          if not coalesce(public.structured_keys_v1(d,array['type','recordId','role','reason']),false)
            or not public.structured_text_v1(d,'reason',0,2000)
            or not coalesce(d->>'role' in ('CONTEXT','SUPPORTING','CONTRADICTING','LIMITATION','COLLECTION_TARGET'),false)
            then raise exception 'INVALID_MATERIAL' using errcode='22023'; end if;
          current_material:=public.structured_material_v1(p_project,d->>'type',(d->>'recordId')::uuid);
          if current_material is null or current_material->>'availability'<>'AVAILABLE'
            then raise exception 'MATERIAL_UNAVAILABLE' using errcode='42501'; end if;
          if e.id is not null and (not public.structured_text_v1(d,'reason',10,2000)
            or e.data->>'recordId' is distinct from d->>'recordId' or e.data->>'type' is distinct from d->>'type')
            then raise exception 'MATERIAL_CHANGE_REASON' using errcode='22023'; end if;
          d:=d||jsonb_build_object('basis',current_material);
        when 'FINDING' then
          if not coalesce(public.structured_keys_v1(d,array['type','title','statement','rationale','limitations','supporting','contradicting','objects']),false)
            or not coalesce(d->>'type' in ('OBSERVATION','ASSUMPTION_LIMITATION','INFORMATION_LIMITATION','HYPOTHESIS_COMPARISON','CONTRADICTION','CHANGE_OBSERVATION','COLLECTION_NEED'),false)
            or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'statement',10,3000)
            or not public.structured_text_v1(d,'rationale',10,2000) or not public.structured_text_v1(d,'limitations',0,2000)
            or not public.structured_ids_v1(p_project,s.id,d->'supporting',array['MATERIAL'])
            or not public.structured_ids_v1(p_project,s.id,d->'contradicting',array['MATERIAL'])
            or not public.structured_ids_v1(p_project,s.id,d->'objects',array['IDEA','ASSUMPTION','QIC_DIMENSION','ACH_EVIDENCE','SIGNPOST','OBSERVATION'])
            then raise exception 'INVALID_FINDING' using errcode='22023'; end if;
        when 'FEEDBACK' then
          if e.id is not null or not coalesce(public.structured_keys_v1(d,array['type','recordId','description','reason','originId','gapId']),false)
            or not coalesce(d->>'type' in ('INFORMATION_GAP','COLLECTION_REQUIREMENT'),false)
            or not public.structured_text_v1(d,'reason',10,2000)
            or (d->>'originId' is not null and not exists(select 1 from public.structured_analysis_entries o
                where o.project_id=p_project and o.session_id=s.id and o.id=(d->>'originId')::uuid and not o.archived))
            then raise exception 'INVALID_FEEDBACK' using errcode='22023'; end if;
          target:=(d->>'recordId')::uuid;
          linked:=(d->>'gapId')::uuid;
          if linked is not null and (d->>'type'<>'COLLECTION_REQUIREMENT' or target is not null
            or public.structured_material_v1(p_project,'INFORMATION_GAP',linked) is null)
            then raise exception 'INVALID_GAP' using errcode='42501'; end if;
          if target is null then
            if not public.structured_text_v1(d,'description',5,case when d->>'type'='INFORMATION_GAP' then 1000 else 4000 end)
              then raise exception 'INVALID_FEEDBACK_DESCRIPTION' using errcode='22023'; end if;
            if d->>'type'='INFORMATION_GAP' then
              insert into public.investigation_information_gaps(project_id,description,created_by)
                values(p_project,d->>'description',actor) returning id into target;
            else
              insert into public.collection_requirements(project_id,requirement,rationale,created_by)
                values(p_project,d->>'description',d->>'reason',actor) returning id into target;
              if linked is not null then
                insert into public.collection_requirement_gap_links(project_id,requirement_id,gap_id,created_by)
                  values(p_project,target,linked,actor);
              end if;
            end if;
          end if;
          current_material:=public.structured_material_v1(p_project,d->>'type',target);
          if current_material is null then raise exception 'FEEDBACK_TARGET_UNAVAILABLE' using errcode='42501'; end if;
          d:=(d-'description')||jsonb_build_object('recordId',target,'basis',current_material);
        when 'RELATION' then
          if not coalesce(public.structured_keys_v1(d,array['sessionId','type','reason']),false)
            or not coalesce(d->>'type' in ('RELATED','INFORMS','CHALLENGES','FOLLOWS_UP'),false)
            or not public.structured_text_v1(d,'reason',10,2000)
            then raise exception 'INVALID_RELATION' using errcode='22023'; end if;
          target:=(d->>'sessionId')::uuid;
          if target=s.id or not exists(select 1 from public.structured_analysis_sessions x where x.id=target and x.project_id=p_project)
            then raise exception 'INVALID_RELATION_TARGET' using errcode='42501'; end if;
          d:=d||jsonb_build_object('targetRevision',(select x.revision from public.structured_analysis_sessions x where x.id=target));
        else d:=public.structured_method_entry_v1(p_project,s.id,s.method,k,d,e.data);
      end case;
      if e.id is null then
        insert into public.structured_analysis_entries(project_id,session_id,kind,data,revision)
        values(p_project,s.id,k,d,s.revision+1) returning * into e;
      else
        update public.structured_analysis_entries x set data=d,revision=s.revision+1,updated_at=clock_timestamp()
        where x.id=e.id returning * into e;
      end if;
    end if;
    update public.structured_analysis_sessions x set revision=s.revision+1,updated_at=clock_timestamp()
      where x.id=s.id returning * into s;
    change:=jsonb_build_object('op',op,'entry',to_jsonb(e));
  end if;
  insert into public.structured_analysis_revisions(project_id,session_id,revision,request_id,input_hash,actor,change)
    values(p_project,s.id,s.revision,p_request,hash,actor,change);
  return query select s.id,s.revision,e.id,false;
end
$$;

create view public.structured_analysis_dependencies_v1 with (security_invoker=true) as
select e.project_id,e.session_id,e.id,e.kind,e.data,
  case when e.kind in ('MATERIAL','FEEDBACK') then public.structured_material_v1(e.project_id,e.data->>'type',(e.data->>'recordId')::uuid)
    when e.kind='RELATION' then (select jsonb_build_object('targetRevision',s.revision,'label',s.title)
      from public.structured_analysis_sessions s where s.project_id=e.project_id and s.id=(e.data->>'sessionId')::uuid)
  end as current_basis
from public.structured_analysis_entries e where not e.archived and e.kind in ('MATERIAL','RELATION','FEEDBACK');

revoke all on public.structured_analysis_dependencies_v1 from public,anon,authenticated;
grant select on public.structured_analysis_dependencies_v1 to authenticated;
revoke all on function public.structured_text_v1(jsonb,text,integer,integer),
  public.structured_keys_v1(jsonb,text[]),public.structured_ids_v1(uuid,uuid,jsonb,text[]),
  public.structured_method_entry_v1(uuid,uuid,text,text,jsonb,jsonb),
  public.structured_save_v1(uuid,uuid,integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.structured_save_v1(uuid,uuid,integer,uuid,jsonb) to authenticated;

create view public.structured_analysis_directory_v1 with (security_invoker=true) as
select s.*, (s.review_on<=current_date) is true or exists(
  select 1 from public.structured_analysis_dependencies_v1 d where d.project_id=s.project_id and d.session_id=s.id
   and (d.kind='MATERIAL' and d.current_basis is distinct from d.data->'basis'
     or d.kind='RELATION' and d.current_basis->'targetRevision' is distinct from d.data->'targetRevision')
) as review_required
from public.structured_analysis_sessions s;
revoke all on public.structured_analysis_directory_v1 from public,anon,authenticated;
grant select on public.structured_analysis_directory_v1 to authenticated;
