-- PREVIEW-4B: owner-scoped queue reads; no new processing ledger.
create view public.processing_queue_v1 with (security_invoker = true) as
select a.project_id, a.id as annotation_id, a.source_id, s.title as source_title,
  a.annotation_type::text as annotation_type, a.anchor_kind::text as anchor_kind,
  a.page_number, a.processing_state::text as processing_state, a.processed_at,
  a.created_at, left(coalesce(nullif(a.selected_text,''),a.comment,''),500) as preview,
  coalesce(a.selected_text,'') || ' ' || coalesce(a.comment,'') as search_text,
  (a.anchor_kind::text <> 'LEGACY_SCREEN' and asset.state::text = 'READY' and s.archived_at is null) as eligible,
  coalesce(o.output_types, '{}'::text[]) as output_types,
  coalesce(o.output_count,0)::integer as output_count,
  coalesce(o.has_mitre,false) as has_mitre
from public.source_annotations a
join public.sources s on s.project_id=a.project_id and s.id=a.source_id
join public.source_assets asset on asset.project_id=a.project_id and asset.id=a.asset_id and asset.source_id=a.source_id
left join lateral (
  select array_agg(distinct x.kind order by x.kind) as output_types,
    count(*) as output_count, bool_or(x.kind='MITRE_TECHNIQUE') as has_mitre
  from (
    select o.output_type::text as kind from public.source_annotation_outputs o
      where o.project_id=a.project_id and o.source_annotation_id=a.id
    union all
    select 'TIMELINE_EVENT' from public.timeline_event_source_annotations t
      where t.project_id=a.project_id and t.source_annotation_id=a.id
    union all
    select 'SOURCE_CLAIM' from public.source_claim_assertions c
      where c.project_id=a.project_id and c.source_annotation_id=a.id
  ) x
) o on true;

-- Separate optional quality relation: base queue remains readable when quality view unavailable.
do $$
begin
  if to_regclass('public.annotation_credibility_current_v1') is not null then
    execute $view$
      create view public.processing_queue_quality_v1 with (security_invoker = true) as
      select q.*, c.subject_status, c.review_id, c.credibility, c.stale,
        c.source_reliability,c.source_reliability_stale
      from public.processing_queue_v1 q
      left join public.annotation_credibility_current_v1 c
        on c.project_id=q.project_id and c.annotation_id=q.annotation_id
    $view$;
    execute 'revoke all on public.processing_queue_quality_v1 from public, anon, authenticated';
    execute 'grant select on public.processing_queue_quality_v1 to authenticated';
  end if;
end $$;

create view public.processing_mapped_techniques_v1 with (security_invoker = true) as
select distinct project_id,mitre_technique_id from public.source_annotation_outputs
where output_type='MITRE_TECHNIQUE' and mitre_technique_id is not null;

revoke all on public.processing_queue_v1,public.processing_mapped_techniques_v1 from public,anon,authenticated;
grant select on public.processing_queue_v1,public.processing_mapped_techniques_v1 to authenticated;
