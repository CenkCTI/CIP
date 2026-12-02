create table public.structured_judgments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(project_id,id)
);
create table public.structured_judgment_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  judgment_id uuid not null,
  revision integer not null check (revision>0),
  request_id uuid not null,
  input_hash text not null check (input_hash ~ '^[0-9a-f]{64}$'),
  supersedes_id uuid,
  status text not null check (status in ('DRAFT','IN_REVIEW','REVIEWED','SUPERSEDED','ARCHIVED')),
  confidence text check (confidence in ('LOW','MODERATE','HIGH')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  question_id uuid,
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=24000),
  reviewed_at timestamptz,
  saved_at timestamptz not null default clock_timestamp(),
  saved_by uuid not null,
  basis_hash text not null check (basis_hash ~ '^[0-9a-f]{64}$'),
  unique(project_id,judgment_id,id),
  unique(project_id,judgment_id,revision),
  unique(project_id,request_id),
  foreign key(project_id,judgment_id) references public.structured_judgments(project_id,id) on delete cascade,
  foreign key(project_id,judgment_id,supersedes_id) references public.structured_judgment_revisions(project_id,judgment_id,id)
    deferrable initially deferred,
  check ((revision=1)=(supersedes_id is null)),
  check ((status='REVIEWED')=(reviewed_at is not null))
);
create table public.structured_judgment_basis (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  judgment_id uuid not null,
  version_id uuid not null,
  role text not null check(role in ('SESSION','HYPOTHESIS','GAP','SUPPORTING','CONTRADICTING','LIMITATION')),
  record_id uuid not null,
  binding jsonb not null check(jsonb_typeof(binding)='object' and octet_length(binding::text)<=8192),
  foreign key(project_id,judgment_id,version_id)
    references public.structured_judgment_revisions(project_id,judgment_id,id) on delete cascade,
  unique(version_id,role,record_id)
);
create index structured_judgment_basis_version on public.structured_judgment_basis(project_id,version_id);
create index structured_judgment_basis_target on public.structured_judgment_basis(project_id,role,record_id);
create trigger structured_judgment_history_immutable before update or delete on public.structured_judgment_revisions
  for each row execute function public.protect_assertion_credibility_review_history();
create trigger structured_judgment_basis_immutable before update or delete on public.structured_judgment_basis
  for each row execute function public.protect_assertion_credibility_review_history();

do $$
declare table_name text;
begin
  foreach table_name in array array['structured_judgments','structured_judgment_revisions','structured_judgment_basis'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on public.%I from public,anon,authenticated',table_name);
    execute format('grant select on public.%I to authenticated',table_name);
    execute format('create policy owned_judgment on public.%I for select to authenticated using (public.project_is_owned(project_id))',table_name);
  end loop;
end
$$;

-- Traverse just the explicitly linked session and its immediate canonical inputs.
-- Do not recursively traverse session relationships or judgment references.
create function public.structured_session_input_v1(p uuid,s uuid) returns text
language sql stable security invoker set search_path='' as $$
with inputs as (
  select id,current_basis as basis from public.structured_analysis_dependencies_v1
    where project_id=p and session_id=s and (
      kind='MATERIAL' or (kind='RELATION' and data->>'type' in ('CHALLENGES','INFORMS'))
    )
  union all
  select e.id,jsonb_build_array(h.id,related.revision,a.revision,a.data->>'status',
      case when e.kind='ACH_EVIDENCE' then public.structured_material_signature_v1(p,s,e.data->'materialIds')
           when e.kind='SIGNPOST' then public.structured_material_signature_v1(p,s,e.data->'monitoring')
           when e.kind='OBSERVATION' then public.structured_material_signature_v1(p,s,e.data->'material') end)
  from public.structured_analysis_entries e
  left join public.analytic_hypothesis_current_v1 h on h.project_id=p and h.hypothesis_id=(e.data->>'hypothesisId')::uuid
  left join public.structured_analysis_sessions related on related.project_id=p and related.id=(e.data->>'relatedSessionId')::uuid
  left join public.structured_analysis_entries a on a.project_id=p and a.id=(e.data->>'assumptionId')::uuid and not a.archived
  where e.project_id=p and e.session_id=s and e.kind in ('ASSUMPTION','ACH_HYPOTHESIS','ACH_EVIDENCE','ACH_ASSUMPTION','SIGNPOST','OBSERVATION')
    and not e.archived
  union all
  select id,public.structured_qic_snapshot_v1(p,s,data->>'scope',
    array(select value::uuid from jsonb_array_elements_text(data->'material')))
    from public.structured_analysis_entries where project_id=p and session_id=s and kind='QIC_SCOPE' and not archived
)
select encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(id,basis) order by id),'[]'::jsonb)::text,'UTF8')),'hex') from inputs
$$;

create function public.structured_judgment_live_v1(p uuid,role text,target uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
  s public.structured_analysis_sessions%rowtype;
  e public.structured_analysis_entries%rowtype;
  h public.analytic_hypothesis_current_v1%rowtype;
  observation public.structured_analysis_entries%rowtype;
  material jsonb;
begin
  if role='SESSION' then
    select * into s from public.structured_analysis_sessions x where x.project_id=p and x.id=target;
    if not found then return null;end if;
    return jsonb_build_object('type','SESSION','id',s.id,'sessionId',s.id,'revision',s.revision,'label',s.title,
      'method',s.method,'version',public.structured_session_input_v1(p,s.id),'updatedAt',s.updated_at);
  elsif role='HYPOTHESIS' then
    select * into h from public.analytic_hypothesis_current_v1 x where x.project_id=p and x.hypothesis_id=target;
    if not found then return null;end if;
    return jsonb_build_object('type','HYPOTHESIS','id',h.hypothesis_id,'revision',h.revision,'label',h.title,
      'version',h.id,'updatedAt',h.authored_at,'status',h.status);
  elsif role='GAP' then
    material:=public.structured_material_v1(p,'INFORMATION_GAP',target);
    if material is null then return null;end if;
    return material||jsonb_build_object('label','Information Gap · '||left(target::text,8),'updatedAt',material->>'version');
  elsif role in ('SUPPORTING','CONTRADICTING','LIMITATION') then
    select * into e from public.structured_analysis_entries x
      where x.project_id=p and x.id=target and not x.archived
        and x.kind in ('MATERIAL','FINDING','ASSUMPTION','QIC_DIMENSION','ACH_EVIDENCE','SIGNPOST','OBSERVATION');
    if not found then return null;end if;
    if e.kind='MATERIAL' then
      material:=public.structured_material_v1(p,e.data->>'type',(e.data->>'recordId')::uuid);
      if material is null or material->>'availability'<>'AVAILABLE' then return null;end if;
    end if;
    if e.kind in ('SIGNPOST','OBSERVATION') then
      select * into observation from public.structured_analysis_entries x
        where x.project_id=p and x.session_id=e.session_id and x.kind='OBSERVATION' and not x.archived
          and x.data->>'signpostId'=case when e.kind='SIGNPOST' then e.id::text else e.data->>'signpostId' end
        order by x.revision desc limit 1;
    end if;
    return jsonb_build_object('type',e.kind,'id',e.id,'sessionId',e.session_id,'revision',e.revision,
      'label',left(coalesce(e.data->>'title',e.data->>'statement',e.data->>'observed',e.data->>'dimension',material->>'label',e.kind),160),
      'material',material,'latestObservation',observation.id,'observationRevision',observation.revision,
      'version',case when e.kind<>'MATERIAL' then public.structured_session_input_v1(p,e.session_id) end,'updatedAt',e.updated_at);
  end if;
  return null;
end
$$;

create function public.structured_judgment_receipt_v1(p uuid,target uuid,expected uuid,request uuid,d jsonb)
returns table(judgment_id uuid,version_id uuid,replayed boolean)
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); existing public.structured_judgment_revisions%rowtype; previous public.structured_judgment_revisions%rowtype;
  j uuid; v uuid; q uuid; replacement uuid; req_hash text; resolved_hash text; pairs jsonb:='[]';
  field text; role_name text; element text; current_binding jsonb; state text:=d->>'status'; review_time timestamptz;
begin
  if actor is null or not exists(select 1 from public.projects where id=p and owner_id=actor)
    then raise exception 'NOT_FOUND' using errcode='42501';end if;
  if request is null or octet_length(d::text)>24000
    or not coalesce(public.structured_keys_v1(d,array['title','statement','question','questionId','status','confidence','confidenceRationale',
      'limitations','alternatives','implications','changeConditions','changeRationale','replacementId','sessions','hypotheses','gaps',
      'supporting','contradicting','limiting']),false)
    or not public.structured_text_v1(d,'title',3,160)
    or not public.structured_text_v1(d,'statement',0,4000)
    or not public.structured_text_v1(d,'question',5,2000)
    or not public.structured_text_v1(d,'confidenceRationale',0,2000)
    or not public.structured_text_v1(d,'limitations',0,2000)
    or not public.structured_text_v1(d,'alternatives',0,2000)
    or not public.structured_text_v1(d,'implications',0,2000)
    or not public.structured_text_v1(d,'changeConditions',0,2000)
    or not public.structured_text_v1(d,'changeRationale',10,2000)
    or not coalesce(state in ('DRAFT','IN_REVIEW','REVIEWED','SUPERSEDED','ARCHIVED'),false)
    or (d->>'confidence' is not null and d->>'confidence' not in ('LOW','MODERATE','HIGH'))
    then raise exception 'INVALID_JUDGMENT' using errcode='22023';end if;

  req_hash:=encode(sha256(convert_to(jsonb_build_array(actor,target,expected,d)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p::text||':judgment:'||request::text,0));
  select * into existing from public.structured_judgment_revisions x where x.project_id=p and x.request_id=request;
  if found then
    if existing.input_hash<>req_hash then raise exception 'REQUEST_REUSED' using errcode='40001';end if;
    return query select existing.judgment_id,existing.id,true;return;
  end if;
  if target is null then
    if state<>'DRAFT' or expected is not null then raise exception 'DRAFT_REQUIRED' using errcode='22023';end if;
  else
    select x.id into j from public.structured_judgments x where x.project_id=p and x.id=target for update;
    if not found then raise exception 'NOT_FOUND' using errcode='42501';end if;
    select * into previous from public.structured_judgment_revisions x
      where x.project_id=p and x.judgment_id=j order by x.revision desc limit 1;
    if previous.id is distinct from expected then raise exception 'EDIT_CONFLICT' using errcode='40001';end if;
    if previous.status in ('ARCHIVED','SUPERSEDED') and state<>'DRAFT'
      then raise exception 'RESTORE_DRAFT_REQUIRED' using errcode='40001';end if;
  end if;
  q:=(d->>'questionId')::uuid;
  if q is not null and not exists(select 1 from public.investigation_questions where project_id=p and id=q)
    then raise exception 'QUESTION_UNAVAILABLE' using errcode='42501';end if;
  replacement:=(d->>'replacementId')::uuid;
  if (state='SUPERSEDED')<>(replacement is not null) or (replacement is not null and (
    replacement=j or not exists(select 1 from public.structured_judgments where project_id=p and id=replacement)))
    then raise exception 'INVALID_REPLACEMENT' using errcode='22023';end if;

  foreach field in array array['sessions','hypotheses','gaps','supporting','contradicting','limiting'] loop
    if jsonb_typeof(d->field)<>'array' or jsonb_array_length(d->field)>30
      then raise exception 'INVALID_BASIS' using errcode='22023';end if;
    role_name:=case field when 'sessions' then 'SESSION' when 'hypotheses' then 'HYPOTHESIS' when 'gaps' then 'GAP'
      when 'supporting' then 'SUPPORTING' when 'contradicting' then 'CONTRADICTING' else 'LIMITATION' end;
    for element in select distinct value from jsonb_array_elements_text(d->field) order by value loop
      current_binding:=public.structured_judgment_live_v1(p,role_name,element::uuid);
      if current_binding is null then raise exception 'BASIS_RECORD_UNAVAILABLE' using errcode='42501';end if;
      pairs:=pairs||jsonb_build_array(jsonb_build_object('role',role_name,'id',element,'binding',current_binding));
    end loop;
  end loop;
  resolved_hash:=encode(sha256(convert_to(pairs::text,'UTF8')),'hex');

  if state='REVIEWED' then
    if not public.structured_text_v1(d,'statement',10,4000)
      or not public.structured_text_v1(d,'confidenceRationale',10,2000) or d->>'confidence' is null
      or not public.structured_text_v1(d,'limitations',10,2000)
      or not public.structured_text_v1(d,'alternatives',10,2000)
      or not public.structured_text_v1(d,'changeConditions',10,2000)
      or not exists(select 1 from jsonb_array_elements(pairs) b where b->>'role' in ('SUPPORTING','CONTRADICTING','GAP','LIMITATION'))
      then raise exception 'INCOMPLETE_JUDGMENT_REVIEW' using errcode='22023';end if;
    if previous.status is distinct from 'IN_REVIEW' or previous.basis_hash is distinct from resolved_hash
      then raise exception 'SAVE_AND_INSPECT_REVIEW_BASIS' using errcode='40001';end if;
    review_time:=clock_timestamp();
  end if;
  if j is null then
    insert into public.structured_judgments(project_id,created_by) values(p,actor) returning id into j;
  end if;
  insert into public.structured_judgment_revisions(project_id,judgment_id,revision,request_id,input_hash,supersedes_id,
    status,confidence,title,question_id,data,reviewed_at,saved_by,basis_hash)
  values(p,j,coalesce(previous.revision,0)+1,request,req_hash,previous.id,state,d->>'confidence',d->>'title',q,d,review_time,actor,resolved_hash)
  returning id into v;
  insert into public.structured_judgment_basis(project_id,judgment_id,version_id,role,record_id,binding)
    select p,j,v,b->>'role',(b->>'id')::uuid,b->'binding' from jsonb_array_elements(pairs) b;
  return query select j,v,false;
end
$$;

create function public.structured_convert_judgment_v1(p uuid,s uuid,question text,d jsonb)
returns uuid language plpgsql set search_path='' as $$
declare j uuid;
begin
  select r.judgment_id into j from public.structured_judgment_receipt_v1(p,null,null,gen_random_uuid(),
    jsonb_build_object('title',d->>'title','statement',d->>'statement','question',question,'questionId',null,'status','DRAFT',
      'confidence',null,'confidenceRationale','','limitations','','alternatives','','implications','','changeConditions','',
      'changeRationale',d->>'rationale','replacementId',null,'sessions',jsonb_build_array(s),'hypotheses','[]'::jsonb,
      'gaps','[]'::jsonb,'supporting','[]'::jsonb,'contradicting','[]'::jsonb,'limiting','[]'::jsonb)) r;
  return j;
end
$$;

create view public.structured_judgment_dependencies_v1 with (security_invoker=true) as
select b.*,public.structured_judgment_live_v1(b.project_id,b.role,b.record_id) as current_binding
from public.structured_judgment_basis b;

create view public.structured_judgment_current_v1 with (security_invoker=true) as
select current.*, exists(select 1 from public.structured_judgment_dependencies_v1 b
  where b.project_id=current.project_id and b.version_id=current.id and b.binding is distinct from b.current_binding) as review_required
from (select distinct on(project_id,judgment_id) * from public.structured_judgment_revisions
  order by project_id,judgment_id,revision desc) current;

revoke all on public.structured_judgment_current_v1,public.structured_judgment_dependencies_v1 from public,anon,authenticated;
grant select on public.structured_judgment_current_v1,public.structured_judgment_dependencies_v1 to authenticated;
revoke all on function public.structured_session_input_v1(uuid,uuid),public.structured_judgment_live_v1(uuid,text,uuid),
  public.structured_judgment_receipt_v1(uuid,uuid,uuid,uuid,jsonb),public.structured_convert_judgment_v1(uuid,uuid,text,jsonb)
  from public,anon,authenticated;
grant execute on function public.structured_session_input_v1(uuid,uuid),public.structured_judgment_live_v1(uuid,text,uuid),
  public.structured_judgment_receipt_v1(uuid,uuid,uuid,uuid,jsonb) to authenticated;

create or replace view public.structured_analysis_directory_v1 with (security_invoker=true) as
select s.*, (s.review_on<=current_date) is true or exists(
  select 1 from public.structured_analysis_dependencies_v1 d where d.project_id=s.project_id and d.session_id=s.id
   and (d.kind='MATERIAL' and d.current_basis is distinct from d.data->'basis'
     or d.kind='RELATION' and d.data->>'type' in ('CHALLENGES','INFORMS')
          and d.current_basis->'targetRevision' is distinct from d.data->'targetRevision')
) or exists(select 1 from public.structured_assumption_dependencies_v1 a
  where a.project_id=s.project_id and a.session_id=s.id and a.review_required)
  or exists(select 1 from public.structured_ach_dependencies_v1 a
  where a.project_id=s.project_id and a.session_id=s.id and a.review_required)
  or exists(select 1 from public.structured_signpost_dependencies_v1 g
  where g.project_id=s.project_id and g.session_id=s.id and (g.overdue or g.review_required))
  or exists(select 1 from public.structured_analysis_entries d
    left join public.structured_analysis_entries scope on scope.project_id=d.project_id
      and scope.session_id=d.session_id and scope.id=(d.data->>'scopeId')::uuid and not scope.archived
    where d.project_id=s.project_id and d.session_id=s.id and d.kind='QIC_DIMENSION' and not d.archived
    and ((d.data->>'reviewOn')::date<=current_date or (d.data->>'scopeRevision')::int is distinct from scope.revision
      or d.data->'snapshot'->>'token' is distinct from public.structured_qic_snapshot_v1(s.project_id,s.id,
         scope.data->>'scope',array(select value::uuid from jsonb_array_elements_text(scope.data->'material')))->>'token')
  )
as review_required
from public.structured_analysis_sessions s;
