-- PREVIEW-3.1D: shared population resolver, exact existing token/distribution
-- semantics, and a bounded owner-checked read contract. No persisted data changes.
create schema if not exists citem_qic_private;
revoke all on schema citem_qic_private from public,anon,authenticated;
grant usage on schema citem_qic_private to authenticated;
create function citem_qic_private.population_v1(p uuid,s uuid,scope text,refs uuid[])
returns table(family text,id uuid,grade text,stale boolean,version jsonb,detail jsonb)
language sql stable security invoker set search_path='' as $$
with selected as materialized (
  select data->>'type' as kind,(data->>'recordId')::uuid as id
  from public.structured_analysis_entries
  where project_id=p and session_id=s and kind='MATERIAL' and not archived
    and scope='SELECTED' and (coalesce(cardinality(refs),0)=0 or id=any(refs))
), derived_annotations as (
  select unnest(i.annotation_ids) as id from selected x join public.fusion_inventory_items i
    on i.project_id=p and i.record_type=x.kind and i.record_id=x.id
    where x.kind not in ('SOURCE','ANNOTATION','SOURCE_CLAIM','SOURCE_CLAIM_ASSERTION')
), related_annotations as (
  select id from selected where kind='ANNOTATION'
  union select a.source_annotation_id from public.source_claim_assertions a
    join selected x on x.kind='SOURCE_CLAIM_ASSERTION' and x.id=a.id where a.project_id=p
  union select a.source_annotation_id from public.source_claim_assertions a
    join selected x on x.kind='SOURCE_CLAIM' and x.id=a.source_claim_id where a.project_id=p
  union select id from derived_annotations
), annotation_rows as materialized (
  select q.annotation_id as id,q.source_id,q.review_id,q.credibility,q.stale,q.provenance,q.subject_status,q.source_title
  from public.annotation_credibility_current_v1 q where q.project_id=p and (scope='INVESTIGATION'
    or q.annotation_id in (select id from related_annotations)
    or q.source_id in (select id from selected where kind='SOURCE'))
), assertion_rows as materialized (
  select a.id,a.stance,a.updated_at,a.source_claim_id,n.source_id,q.review_id,r.credibility,q.stale,
     own_annotation.updated_at as annotation_updated_at,c.updated_at as claim_updated_at,c.claim_summary
  from public.source_claim_assertions a
  join annotation_rows n on n.id=a.source_annotation_id
  join public.source_annotations own_annotation on own_annotation.project_id=p and own_annotation.id=a.source_annotation_id
  join public.source_claims c on c.project_id=p and c.id=a.source_claim_id
  left join public.collection_assertion_quality_v1 q on q.project_id=a.project_id and q.assertion_id=a.id
  left join public.assertion_credibility_reviews r on r.id=q.review_id
  where a.project_id=p and (
    scope='INVESTIGATION' or a.id in (select id from selected where kind='SOURCE_CLAIM_ASSERTION')
      or a.source_claim_id in (select id from selected where kind='SOURCE_CLAIM')
      or a.source_annotation_id in (select id from selected where kind='ANNOTATION')
      or n.source_id in (select id from selected where kind='SOURCE')
      or a.source_annotation_id in (select id from derived_annotations)
  )
), source_rows as materialized (
  select s.id,s.title,s.updated_at,s.archived_at,r.id as review_id,r.rating,
     r.id is not null and r.source_updated_at is distinct from s.updated_at as stale
  from public.sources s
  left join lateral (select id,rating,source_updated_at from public.source_reliability_reviews
    where project_id=p and source_id=s.id order by revision desc limit 1) r on true
  where s.project_id=p and (scope='INVESTIGATION' or s.id in (select source_id from annotation_rows)
    or s.id in (select id from selected where kind='SOURCE'))
), line as materialized (
  select l.id,l.relation,l.context_fingerprint,l.from_assertion_id,l.to_assertion_id,l.from_source_id,l.to_source_id,
    f.title as from_source_title,t.title as to_source_title,a.source_claim_id as from_claim_id,b.source_claim_id as to_claim_id,
    l.reviewed_at,l.revision,l.rationale,
    (f.id is distinct from l.from_source_id or t.id is distinct from l.to_source_id or greatest(a.updated_at,b.updated_at,a.annotation_updated_at,b.annotation_updated_at,a.claim_updated_at,b.claim_updated_at,f.updated_at,t.updated_at)>l.reviewed_at) as context_changed,
    l.relation='INDEPENDENT_OBSERVATION' and a.source_claim_id=b.source_claim_id
      and a.stance=b.stance and a.stance::text in ('ASSERTS','DENIES')
      and f.id=l.from_source_id and t.id=l.to_source_id and f.id<>t.id
      and greatest(a.updated_at,b.updated_at,a.annotation_updated_at,b.annotation_updated_at,
        a.claim_updated_at,b.claim_updated_at,f.updated_at,t.updated_at)<=l.reviewed_at as usable_independence
  from public.assertion_lineage_current_v1 l
  join assertion_rows a on a.id=l.from_assertion_id
  join assertion_rows b on b.id=l.to_assertion_id
  join source_rows f on f.id=a.source_id
  join source_rows t on t.id=b.source_id
  where l.project_id=p and f.archived_at is null and t.archived_at is null
), state as (
  select 'source' family,id,case when archived_at is not null then 'Unavailable' else coalesce(rating,'Not evaluated') end as grade,
    stale,jsonb_build_array(updated_at,review_id,archived_at) as version,
    jsonb_build_object('label',left(title,240),'sourceId',id,'reviewId',review_id,'archived',archived_at is not null) as detail from source_rows
  union all
  select 'annotation',id,case when subject_status<>'ACTIVE' then 'Unavailable' else coalesce(credibility::text,'Not evaluated') end,
    stale,jsonb_build_array(provenance,review_id,subject_status),
    jsonb_build_object('label',left(coalesce(source_title,'Unknown source'),200)||' · Annotation '||left(id::text,8),'sourceId',source_id,'reviewId',review_id,'subjectStatus',subject_status) from annotation_rows
  union all
  select 'assertion',id,case when stale is null then 'Unavailable' else coalesce(credibility::text,'Not evaluated') end,
    coalesce(stale,false),jsonb_build_array(updated_at,review_id,source_claim_id,stance),
    jsonb_build_object('label',left(claim_summary,240),'sourceId',source_id,'claimId',source_claim_id,'reviewId',review_id,'stance',stance) from assertion_rows
  union all
  select 'lineage',id,relation,false,jsonb_build_array(context_fingerprint,usable_independence),
    jsonb_build_object('label',left(from_source_title,120)||' → '||left(to_source_title,120),
      'fromAssertionId',from_assertion_id,'toAssertionId',to_assertion_id,'fromSourceId',from_source_id,'toSourceId',to_source_id,
      'fromSourceTitle',left(from_source_title,160),'toSourceTitle',left(to_source_title,160),'fromClaimId',from_claim_id,'toClaimId',to_claim_id,
      'reviewedAt',reviewed_at,'revision',revision,'rationale',left(rationale,4000),
      'reviewState',case when context_changed then 'CONTEXT_CHANGED' else 'RECORDED' end,'usableIndependent',coalesce(usable_independence,false)) from line
)
select x.family,x.id,x.grade,x.stale,x.version,x.detail from state x
where scope in ('INVESTIGATION','SELECTED') and exists (
 select 1 from public.structured_analysis_sessions where project_id=p and id=s and method='QIC'
)
$$;
revoke all on function citem_qic_private.population_v1(uuid,uuid,text,uuid[]) from public,anon,authenticated;
grant execute on function citem_qic_private.population_v1(uuid,uuid,text,uuid[]) to authenticated;

-- Preserve the original JSON and token format (family/id/grade/stale/version);
-- additional row details never enter historical token computation.
create or replace function public.structured_qic_snapshot_v1(p uuid,s uuid,scope text,refs uuid[])
returns jsonb language sql stable security invoker set search_path='' as $$
with state as materialized (select family,id,grade,stale,version from citem_qic_private.population_v1(p,s,scope,refs)), distribution as (
  select family,jsonb_object_agg(grade,n) as grades from (select family,grade,count(*) n from state group by family,grade) x group by family
), stale_totals as (
  select family,count(*) filter(where stale) as n from state group by family
)
select case when scope in ('INVESTIGATION','SELECTED') and exists (
  select 1 from public.structured_analysis_sessions where project_id=p and id=s and method='QIC'
) then jsonb_build_object(
  'scope',scope,'eligibleIndependent',(select count(*) from state where family='lineage' and (version->>1)::boolean is true),'counts',coalesce((select jsonb_object_agg(family,grades) from distribution),'{}'::jsonb),
  'stale',coalesce((select jsonb_object_agg(family,n) from stale_totals),'{}'::jsonb),
  'token',encode(sha256(convert_to(coalesce((select string_agg(
    encode(sha256(convert_to(jsonb_build_array(family,id,grade,stale,version)::text,'UTF8')),'hex'),
    '|' order by family,id) from state),''),'UTF8')),'hex'))
end
$$;

create function public.structured_qic_drilldown_v1(p uuid,s uuid,p_scope_revision integer,p_token text,p_family text,p_grade text,p_page integer)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare scope_entry public.structured_analysis_entries%rowtype;
 refs uuid[]; snap jsonb; result jsonb; total bigint;
begin
 if auth.uid() is null or not exists(select 1 from public.projects x where x.id=p and x.owner_id=auth.uid())
   or not exists(select 1 from public.structured_analysis_sessions x where x.project_id=p and x.id=s and x.method='QIC') then
   raise exception 'NOT_FOUND' using errcode='42501';
 end if;
 if p_page is null or p_page not between 1 and 500 or p_token is null or p_token !~ '^[a-f0-9]{64}$'
   or p_family is null or p_family not in ('source','annotation','assertion','lineage')
   or (p_grade is not null and not coalesce(case p_family
     when 'source' then p_grade in ('A','B','C','D','E','F','Not evaluated','Unavailable','STALE')
     when 'annotation' then p_grade in ('1','2','3','4','5','6','Not evaluated','Unavailable','STALE')
     when 'assertion' then p_grade in ('1','2','3','4','5','6','Not evaluated','Unavailable','STALE')
     when 'lineage' then p_grade in ('CITES','DERIVED_FROM','SHARES_PRIMARY_SOURCE','INDEPENDENT_OBSERVATION','UNCLEAR')
   end,false)) then raise exception 'INVALID_QIC_FILTER' using errcode='22023';end if;
 select * into scope_entry from public.structured_analysis_entries
  where project_id=p and session_id=s and kind='QIC_SCOPE' and not archived;
 if not found or scope_entry.revision is distinct from p_scope_revision then return jsonb_build_object('status','changed');end if;
 refs:=array(select value::uuid from jsonb_array_elements_text(scope_entry.data->'material'));
 snap:=public.structured_qic_snapshot_v1(p,s,scope_entry.data->>'scope',refs);
 if snap is null or snap->>'token' is distinct from p_token then return jsonb_build_object('status','changed');end if;
 with population as materialized (
   select x.id,x.grade,x.stale,x.detail from citem_qic_private.population_v1(p,s,scope_entry.data->>'scope',refs) x
   where x.family=p_family and (p_grade is null or (p_grade='STALE' and x.stale) or x.grade=p_grade)
 ), page_rows as (
   select * from population order by id limit 20 offset (p_page-1)*20
 )
 select (select count(*) from population),coalesce((select jsonb_agg(
    jsonb_build_object('id',r.id,'grade',r.grade,'stale',coalesce(r.stale,false),'detail',r.detail) order by r.id) from page_rows r),'[]'::jsonb)
 into total,result;
 return jsonb_build_object('status','ready','token',p_token,'scopeRevision',scope_entry.revision,
   'family',p_family,'grade',p_grade,'page',p_page,'pageSize',20,'total',total,'rows',result);
end
$$;
revoke all on function public.structured_qic_drilldown_v1(uuid,uuid,integer,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.structured_qic_drilldown_v1(uuid,uuid,integer,text,text,text,integer) to authenticated;
comment on function public.structured_qic_drilldown_v1(uuid,uuid,integer,text,text,text,integer) is
 'Owner-checked QIC saved scope, token-bound server-side grade filtering and stable 20-row pagination. No quality write.';
