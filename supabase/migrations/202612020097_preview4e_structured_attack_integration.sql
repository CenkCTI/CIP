-- PREVIEW-4E: reuse the existing Structured Analysis material/dependency contract.
-- A technique reference and an explicit behavioral-assessment dependency remain distinct.

-- Preserve the existing resolver as a private base while keeping the original
-- function OID for all PREVIEW-3 SQL dependencies that already reference it.
do $$
declare definition text;
begin
  select pg_get_functiondef('public.structured_material_v1(uuid,text,uuid)'::regprocedure) into definition;
  execute replace(definition,'public.structured_material_v1','public.structured_material_base_v1');
end
$$;
revoke all on function public.structured_material_base_v1(uuid,text,uuid) from public,anon,authenticated;

create or replace function public.structured_material_v1(p_project uuid,p_type text,p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; current_review public.technique_behavior_assessment_current_v1%rowtype;
  technique public.mitre_techniques%rowtype; mappings jsonb;
begin
  if auth.uid() is null or not exists(select 1 from public.projects p where p.id=p_project and p.owner_id=auth.uid())
    then raise exception 'NOT_FOUND' using errcode='42501';end if;
  if p_type='BEHAVIOR_ASSESSMENT' then
    select * into current_review from public.technique_behavior_assessment_current_v1 r
      where r.project_id=p_project and r.assessment_id=p_id;
    if not found then return null;end if;
    select * into technique from public.mitre_techniques t
      where t.project_id=p_project and t.id=current_review.mitre_technique_id;
    if not found then return null;end if;
    return jsonb_build_object('type',p_type,'id',p_id,
      'label',left(technique.technique_id||' · '||technique.technique_name||' · '||replace(current_review.assessment_status,'_',' '),160),
      'version',current_review.id,'status',current_review.assessment_status,'availability','AVAILABLE',
      'source',null,'annotation',null,'assertion',null,'lineage','[]'::jsonb,
      'attack',jsonb_build_object('techniqueId',technique.id,'attackId',technique.technique_id,
        'assessmentId',current_review.assessment_id,'assessmentReviewId',current_review.id,
        'assessmentRevision',current_review.revision,'scope',current_review.assessment_scope,
        'context',current_review.assessment_context,'rationale',current_review.assessment_rationale,
        'reviewRequired',current_review.review_required,'supporting',current_review.supporting_reference_ids,
        'contradicting',current_review.contradicting_reference_ids,'limitations',current_review.limitations,
        'coverage',current_review.coverage_context,'catalogRelease',current_review.catalog_release_id));
  end if;
  result:=public.structured_material_base_v1(p_project,p_type,p_id);
  if result is null or p_type<>'MITRE' then return result;end if;
  select coalesce(jsonb_agg(jsonb_build_object('annotationId',o.source_annotation_id,
    'context',o.mapping_context,'origin',o.mapping_origin,'catalogRelease',o.attack_catalog_release)
    order by o.created_at,o.id),'[]'::jsonb) into mappings
  from (select * from public.source_annotation_outputs o where o.project_id=p_project
    and o.mitre_technique_id=p_id and o.output_type='MITRE_TECHNIQUE' order by o.created_at,o.id limit 100) o;
  return result||jsonb_build_object('attack',jsonb_build_object('mappingCount',
    (select count(*) from public.source_annotation_outputs o where o.project_id=p_project
      and o.mitre_technique_id=p_id and o.output_type='MITRE_TECHNIQUE'),
    'mappings',mappings,'mappingsTruncated',(select count(*) from public.source_annotation_outputs o
      where o.project_id=p_project and o.mitre_technique_id=p_id and o.output_type='MITRE_TECHNIQUE')>100));
end
$$;

grant execute on function public.structured_material_v1(uuid,text,uuid) to authenticated;
comment on function public.structured_material_v1(uuid,text,uuid) is
  'Canonical Structured Analysis material resolver. MITRE is taxonomy/mapping context; BEHAVIOR_ASSESSMENT explicitly pins the current immutable assessment revision.';
