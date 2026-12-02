create unique index structured_unique_qic_scope on public.structured_analysis_entries(session_id)
  where kind='QIC_SCOPE' and not archived;
create unique index structured_unique_qic_dimension on public.structured_analysis_entries(session_id,(data->>'dimension'))
  where kind='QIC_DIMENSION' and not archived;

create function public.structured_qic_snapshot_v1(p uuid,s uuid,scope text,refs uuid[])
returns jsonb language sql stable security invoker set search_path='' as $$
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
  select q.annotation_id as id,q.source_id,q.review_id,q.credibility,q.stale,q.provenance,q.subject_status
  from public.annotation_credibility_current_v1 q where q.project_id=p and (scope='INVESTIGATION'
    or q.annotation_id in (select id from related_annotations)
    or q.source_id in (select id from selected where kind='SOURCE'))
), assertion_rows as materialized (
  select a.id,a.stance,a.updated_at,a.source_claim_id,n.source_id,q.review_id,r.credibility,q.stale,
     own_annotation.updated_at as annotation_updated_at,c.updated_at as claim_updated_at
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
  select s.id,s.updated_at,s.archived_at,r.id as review_id,r.rating,
     r.id is not null and r.source_updated_at is distinct from s.updated_at as stale
  from public.sources s
  left join lateral (select id,rating,source_updated_at from public.source_reliability_reviews
    where project_id=p and source_id=s.id order by revision desc limit 1) r on true
  where s.project_id=p and (scope='INVESTIGATION' or s.id in (select source_id from annotation_rows)
    or s.id in (select id from selected where kind='SOURCE'))
), line as materialized (
  select l.id,l.relation,l.context_fingerprint,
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
    stale,jsonb_build_array(updated_at,review_id,archived_at) as version from source_rows
  union all
  select 'annotation',id,case when subject_status<>'ACTIVE' then 'Unavailable' else coalesce(credibility::text,'Not evaluated') end,
    stale,jsonb_build_array(provenance,review_id,subject_status) from annotation_rows
  union all
  select 'assertion',id,case when stale is null then 'Unavailable' else coalesce(credibility::text,'Not evaluated') end,
    coalesce(stale,false),jsonb_build_array(updated_at,review_id,source_claim_id,stance) from assertion_rows
  union all
  select 'lineage',id,relation,false,jsonb_build_array(context_fingerprint,usable_independence) from line
), distribution as (
  select family,jsonb_object_agg(grade,n) as grades from (select family,grade,count(*) n from state group by family,grade) x group by family
), stale_totals as (
  select family,count(*) filter(where stale) as n from state group by family
)
select case when scope in ('INVESTIGATION','SELECTED') and exists (
  select 1 from public.structured_analysis_sessions where project_id=p and id=s and method='QIC'
) then jsonb_build_object(
  'scope',scope,'eligibleIndependent',(select count(*) from line where usable_independence),'counts',coalesce((select jsonb_object_agg(family,grades) from distribution),'{}'::jsonb),
  'stale',coalesce((select jsonb_object_agg(family,n) from stale_totals),'{}'::jsonb),
  'token',encode(sha256(convert_to(coalesce((select string_agg(
    encode(sha256(convert_to(jsonb_build_array(family,id,grade,stale,version)::text,'UTF8')),'hex'),
    '|' order by family,id) from state),''),'UTF8')),'hex'))
end
$$;

create function public.structured_qic_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare scope_entry public.structured_analysis_entries%rowtype;
  allowed text[]; summary jsonb; refs uuid[];
begin
  if m is distinct from 'QIC' then raise exception 'INVALID_METHOD' using errcode='22023';end if;
  if k='QIC_SCOPE' then
    if not coalesce(public.structured_keys_v1(d,array['scope','material','definition']),false)
      or not coalesce(d->>'scope' in ('SELECTED','INVESTIGATION'),false)
      or not public.structured_text_v1(d,'definition',10,2000)
      or not public.structured_ids_v1(p,s,d->'material',array['MATERIAL'])
      then raise exception 'INVALID_QIC_SCOPE' using errcode='22023';end if;
    return d;
  end if;
  if k is distinct from 'QIC_DIMENSION'
    or not coalesce(public.structured_keys_v1(d,array['dimension','state','rationale','limitations','reviewOn','material']),false)
    or not public.structured_text_v1(d,'rationale',10,2000)
    or not public.structured_text_v1(d,'limitations',0,2000)
    or not public.structured_ids_v1(p,s,d->'material',array['MATERIAL'])
    or (old_data is not null and old_data->>'dimension' is distinct from d->>'dimension')
    then raise exception 'INVALID_QIC_DIMENSION' using errcode='22023';end if;
  allowed:=case d->>'dimension'
    when 'SOURCE_DIVERSITY' then array['BROAD','LIMITED','NARROW','UNKNOWN']
    when 'INDEPENDENT_CORROBORATION' then array['ESTABLISHED','PARTIAL','NOT_ESTABLISHED','UNKNOWN']
    when 'INFORMATION_SUFFICIENCY' then array['SUFFICIENT','PARTIAL','INSUFFICIENT','UNKNOWN']
    when 'TEMPORAL_RELEVANCE' then array['CURRENT','MIXED','OUTDATED','UNKNOWN']
    when 'POTENTIAL_BIAS' then array['IDENTIFIED','POSSIBLE','NOT_IDENTIFIED','UNKNOWN']
    when 'COLLECTION_LIMITATIONS' then array['MATERIAL','LIMITED','NONE_IDENTIFIED','UNKNOWN']
    when 'CONTRADICTORY_INFORMATION' then array['IDENTIFIED','NONE_IDENTIFIED','UNKNOWN']
  end;
  if not coalesce(d->>'state'=any(allowed),false) then raise exception 'INVALID_QIC_STATE' using errcode='22023';end if;
  perform (d->>'reviewOn')::date;
  select * into scope_entry from public.structured_analysis_entries
    where project_id=p and session_id=s and kind='QIC_SCOPE' and not archived;
  if not found then raise exception 'QIC_SCOPE_REQUIRED' using errcode='22023';end if;
  refs:=array(select value::uuid from jsonb_array_elements_text(scope_entry.data->'material'));
  summary:=public.structured_qic_snapshot_v1(p,s,scope_entry.data->>'scope',refs);
  if d->>'dimension'='INDEPENDENT_CORROBORATION' and d->>'state'='ESTABLISHED' then
    if jsonb_array_length(d->'material')=0
      or not coalesce((public.structured_qic_snapshot_v1(p,s,'SELECTED',
         array(select value::uuid from jsonb_array_elements_text(d->'material')))->>'eligibleIndependent')::integer>0,false)
      then raise exception 'INDEPENDENT_REPORTING_BASIS_REQUIRED' using errcode='22023';end if;
  end if;
  return d||jsonb_build_object('snapshot',summary,'scopeId',scope_entry.id,'scopeRevision',scope_entry.revision,
    'scopeDefinition',scope_entry.data->>'definition','scopeMaterial',scope_entry.data->'material');
end
$$;
revoke all on function public.structured_qic_entry_v1(uuid,uuid,text,text,jsonb,jsonb),
  public.structured_qic_snapshot_v1(uuid,uuid,text,uuid[]) from public,anon,authenticated;
grant execute on function public.structured_qic_snapshot_v1(uuid,uuid,text,uuid[]) to authenticated;
