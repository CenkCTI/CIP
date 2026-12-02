-- PREVIEW-4D: analyst-controlled, append-only behavioral assessments.
-- Assessment state is distinct from mapping context, source quality and confidence.

create table public.technique_behavior_assessments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  mitre_technique_id uuid not null,
  assessment_scope text not null check (assessment_scope='INVESTIGATION'),
  created_by uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique(project_id,id),
  unique(project_id,mitre_technique_id,assessment_scope),
  foreign key(project_id,mitre_technique_id)
    references public.mitre_techniques(project_id,id) on delete cascade
);

create table public.technique_behavior_assessment_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  assessment_id uuid not null,
  mitre_technique_id uuid not null,
  revision integer not null check(revision>0),
  supersedes_id uuid,
  request_id uuid not null,
  input_fingerprint text not null check(input_fingerprint ~ '^[0-9a-f]{64}$'),
  assessment_scope text not null check(assessment_scope='INVESTIGATION'),
  assessment_context text not null check(char_length(btrim(assessment_context)) between 3 and 2000),
  observation_start date,
  observation_end date,
  assessment_status text not null check(assessment_status in
    ('SUSPECTED','ASSESSED_OBSERVED','INCONCLUSIVE','ASSESSED_NOT_OBSERVED')),
  assessment_rationale text not null check(char_length(btrim(assessment_rationale)) between 10 and 4000),
  supporting_reference_ids uuid[] not null default '{}',
  contradicting_reference_ids uuid[] not null default '{}',
  limitations text not null default '' check(char_length(limitations)<=4000),
  coverage_context text not null default '' check(char_length(coverage_context)<=4000),
  alternative_interpretations text not null default '' check(char_length(alternative_interpretations)<=4000),
  catalog_release_id text not null,
  technique_version_token text not null check(technique_version_token ~ '^[0-9a-f]{64}$'),
  material_fingerprint text not null check(material_fingerprint ~ '^[0-9a-f]{64}$'),
  reviewed_by uuid not null,
  reviewed_at timestamptz not null default clock_timestamp(),
  unique(project_id,assessment_id,id),
  unique(project_id,assessment_id,revision),
  unique(project_id,request_id),
  foreign key(project_id,assessment_id)
    references public.technique_behavior_assessments(project_id,id) on delete cascade,
  foreign key(project_id,mitre_technique_id)
    references public.mitre_techniques(project_id,id) on delete cascade,
  foreign key(project_id,assessment_id,supersedes_id)
    references public.technique_behavior_assessment_reviews(project_id,assessment_id,id),
  check((revision=1)=(supersedes_id is null)),
  check(observation_start is null or observation_end is null or observation_start<=observation_end),
  check(cardinality(supporting_reference_ids)<=50 and cardinality(contradicting_reference_ids)<=50)
);

create index technique_behavior_reviews_technique
  on public.technique_behavior_assessment_reviews(project_id,mitre_technique_id,revision desc);
create trigger technique_behavior_review_history_immutable before update or delete
  on public.technique_behavior_assessment_reviews for each row
  execute function public.protect_assertion_credibility_review_history();

do $$
declare table_name text;
begin
  foreach table_name in array array['technique_behavior_assessments','technique_behavior_assessment_reviews'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on public.%I from public,anon,authenticated',table_name);
    execute format('grant select on public.%I to authenticated',table_name);
    execute format('create policy owned_behavior_assessment on public.%I for select to authenticated using (public.project_is_owned(project_id))',table_name);
  end loop;
end
$$;

create function public.technique_behavior_material_fingerprint_v1(
  p_project uuid,p_technique uuid,p_supporting uuid[],p_contradicting uuid[]
) returns text language sql stable security invoker set search_path='' as $$
  with refs as (
    select 'SUPPORTING'::text role,unnest(coalesce(p_supporting,'{}')) id
    union all select 'CONTRADICTING',unnest(coalesce(p_contradicting,'{}'))
  ), snapshots as (
    select r.role,r.id,q.subject_status,q.provenance,q.review_id,q.revision,q.stale,
      coalesce((select jsonb_agg(jsonb_build_array(o.id,o.output_action,o.mapping_origin,o.raw_value,
        o.normalized_value,o.attack_catalog_release,o.attack_catalog_id,o.mapping_context,o.mapping_rationale,o.created_at)
        order by o.id) from public.source_annotation_outputs o
        where o.project_id=p_project and o.source_annotation_id=r.id
          and o.output_type='MITRE_TECHNIQUE' and o.mitre_technique_id=p_technique),'[]'::jsonb) mappings
    from refs r left join public.annotation_credibility_current_v1 q
      on q.project_id=p_project and q.annotation_id=r.id
  ), technique as (
    select t.id,t.technique_id,t.technique_name,t.updated_at,
      (select jsonb_build_array(c.name,c.tactics,c.revoked,c.deprecated)
       from public.attack_catalog_mapping_reference c
       where c.attack_id=t.technique_id
       order by split_part(c.release_version,'.',1)::integer desc,
         split_part(c.release_version,'.',2)::integer desc limit 1) catalog
    from public.mitre_techniques t where t.project_id=p_project and t.id=p_technique
  )
  select encode(sha256(convert_to(jsonb_build_array(
    (select to_jsonb(technique) from technique),
    coalesce((select jsonb_agg(jsonb_build_array(role,id,subject_status,provenance,review_id,revision,stale,mappings)
      order by role,id) from snapshots),'[]'::jsonb))::text,'UTF8')),'hex')
$$;

create function public.save_technique_behavior_assessment_v1(
  p_project uuid,p_technique uuid,p_assessment uuid,p_expected_review uuid,p_request uuid,
  p_status text,p_context text,p_observation_start date,p_observation_end date,p_rationale text,
  p_supporting uuid[],p_contradicting uuid[],p_limitations text,p_coverage_context text,
  p_alternative_interpretations text
) returns table(assessment_id uuid,review_id uuid,revision integer,replayed boolean)
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); root public.technique_behavior_assessments%rowtype;
  previous public.technique_behavior_assessment_reviews%rowtype;
  existing public.technique_behavior_assessment_reviews%rowtype;
  technique public.mitre_techniques%rowtype; saved public.technique_behavior_assessment_reviews%rowtype;
  support uuid[]:=coalesce(p_supporting,'{}'); contradict uuid[]:=coalesce(p_contradicting,'{}');
  context_text text:=btrim(coalesce(p_context,'')); rationale_text text:=btrim(coalesce(p_rationale,''));
  limitations_text text:=btrim(coalesce(p_limitations,'')); coverage_text text:=btrim(coalesce(p_coverage_context,''));
  alternatives_text text:=btrim(coalesce(p_alternative_interpretations,''));
  material_token text; technique_token text; request_token text;
begin
  if actor is null or not exists(select 1 from public.projects where id=p_project and owner_id=actor)
    then raise exception 'NOT_FOUND' using errcode='42501';end if;
  if p_request is null or p_status not in ('SUSPECTED','ASSESSED_OBSERVED','INCONCLUSIVE','ASSESSED_NOT_OBSERVED')
    or char_length(context_text) not between 3 and 2000 or char_length(rationale_text) not between 10 and 4000
    or char_length(limitations_text)>4000 or char_length(coverage_text)>4000 or char_length(alternatives_text)>4000
    or cardinality(support)>50 or cardinality(contradict)>50
    or (p_observation_start is not null and p_observation_end is not null and p_observation_start>p_observation_end)
    then raise exception 'INVALID_ASSESSMENT' using errcode='22023';end if;
  if p_status='ASSESSED_OBSERVED' and (cardinality(support)=0 or char_length(limitations_text)<3)
    then raise exception 'OBSERVED_BASIS_REQUIRED' using errcode='22023';end if;
  if p_status='ASSESSED_NOT_OBSERVED' and (cardinality(support)=0 or p_observation_start is null
    or p_observation_end is null or char_length(coverage_text)<10 or char_length(limitations_text)<10)
    then raise exception 'SCOPED_COVERAGE_REQUIRED' using errcode='22023';end if;
  if exists(select 1 from unnest(support) x join unnest(contradict) y on x=y)
    then raise exception 'REFERENCE_ROLE_CONFLICT' using errcode='22023';end if;

  select * into technique from public.mitre_techniques t where t.project_id=p_project and t.id=p_technique for share;
  if not found then raise exception 'TECHNIQUE_UNAVAILABLE' using errcode='42501';end if;
  if (select count(distinct id) from unnest(support||contradict) id)<>cardinality(support)+cardinality(contradict)
    or exists(select 1 from unnest(support||contradict) id where not exists(
      select 1 from public.annotation_credibility_subject_v1 a
      where a.project_id=p_project and a.annotation_id=id and a.subject_status='ACTIVE'))
    then raise exception 'REFERENCE_UNAVAILABLE' using errcode='42501';end if;

  material_token:=public.technique_behavior_material_fingerprint_v1(p_project,p_technique,support,contradict);
  technique_token:=encode(sha256(convert_to(jsonb_build_array(technique.id,technique.technique_id,
    technique.technique_name,technique.updated_at,'20.1')::text,'UTF8')),'hex');
  request_token:=encode(sha256(convert_to(jsonb_build_array(actor,p_technique,p_assessment,p_expected_review,
    p_status,context_text,p_observation_start,p_observation_end,rationale_text,support,contradict,
    limitations_text,coverage_text,alternatives_text,material_token)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(p_project::text||':behavior:'||p_request::text,0));
  select * into existing from public.technique_behavior_assessment_reviews r
    where r.project_id=p_project and r.request_id=p_request;
  if found then
    if existing.input_fingerprint<>request_token then raise exception 'REQUEST_ID_REUSED' using errcode='40001';end if;
    return query select existing.assessment_id,existing.id,existing.revision,true;return;
  end if;

  if p_assessment is null then
    if p_expected_review is not null then raise exception 'EDIT_CONFLICT' using errcode='40001';end if;
    insert into public.technique_behavior_assessments(project_id,mitre_technique_id,assessment_scope,created_by)
      values(p_project,p_technique,'INVESTIGATION',actor) returning * into root;
  else
    select * into root from public.technique_behavior_assessments a
      where a.project_id=p_project and a.id=p_assessment and a.mitre_technique_id=p_technique for update;
    if not found then raise exception 'NOT_FOUND' using errcode='42501';end if;
    select * into previous from public.technique_behavior_assessment_reviews r
      where r.project_id=p_project and r.assessment_id=root.id order by r.revision desc limit 1;
    if previous.id is distinct from p_expected_review then raise exception 'EDIT_CONFLICT' using errcode='40001';end if;
  end if;
  insert into public.technique_behavior_assessment_reviews(project_id,assessment_id,mitre_technique_id,revision,
    supersedes_id,request_id,input_fingerprint,assessment_scope,assessment_context,observation_start,observation_end,
    assessment_status,assessment_rationale,supporting_reference_ids,contradicting_reference_ids,limitations,
    coverage_context,alternative_interpretations,catalog_release_id,technique_version_token,material_fingerprint,reviewed_by)
  values(p_project,root.id,p_technique,coalesce(previous.revision,0)+1,previous.id,p_request,request_token,
    'INVESTIGATION',context_text,p_observation_start,p_observation_end,p_status,rationale_text,support,contradict,
    limitations_text,coverage_text,alternatives_text,'20.1',technique_token,material_token,actor)
  returning * into saved;
  return query select root.id,saved.id,saved.revision,false;
exception when unique_violation then
  raise exception 'EDIT_CONFLICT' using errcode='40001';
end
$$;

create view public.technique_behavior_assessment_current_v1 with (security_invoker=true) as
select r.*,r.material_fingerprint is distinct from public.technique_behavior_material_fingerprint_v1(
  r.project_id,r.mitre_technique_id,r.supporting_reference_ids,r.contradicting_reference_ids) as review_required
from (select distinct on(project_id,assessment_id) *
  from public.technique_behavior_assessment_reviews order by project_id,assessment_id,revision desc) r;

revoke all on public.technique_behavior_assessment_current_v1 from public,anon,authenticated;
grant select on public.technique_behavior_assessment_current_v1 to authenticated;
revoke all on function public.technique_behavior_material_fingerprint_v1(uuid,uuid,uuid[],uuid[]),
  public.save_technique_behavior_assessment_v1(uuid,uuid,uuid,uuid,uuid,text,text,date,date,text,uuid[],uuid[],text,text,text)
  from public,anon,authenticated;
grant execute on function public.technique_behavior_material_fingerprint_v1(uuid,uuid,uuid[],uuid[]),
  public.save_technique_behavior_assessment_v1(uuid,uuid,uuid,uuid,uuid,text,text,date,date,text,uuid[],uuid[],text,text,text)
  to authenticated;

comment on table public.technique_behavior_assessment_reviews is
  'Immutable analyst assessment revisions. Status is not source reporting context, confidence, corroboration or attribution.';
