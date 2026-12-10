-- Additive binding support for intrusion records; existing immutable judgments are not rewritten.
-- Keep original signature for sessions without newly introduced record pins.
create or replace function public.structured_session_input_v1(p uuid,s uuid) returns text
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
  union all
  -- One-hop explicit record pins only. Do not follow recursive model links.
  select e.id,coalesce((
    select jsonb_agg(
      jsonb_build_array(q.pin->>'id',t.revision,ts.status,external_basis.value)
      order by q.pin->>'id'
    )
    from jsonb_array_elements(coalesce(e.data->'recordPins','[]'::jsonb)||coalesce(e.data->'witnessPins','[]'::jsonb)) as q(pin)
    left join public.structured_analysis_entries t on t.project_id=p and t.id::text=q.pin->>'id' and not t.archived
      and t.session_id::text=coalesce(q.pin->>'sessionId',s::text)
    left join public.structured_analysis_sessions ts on ts.project_id=p and ts.id=t.session_id
    left join lateral (
      select coalesce(jsonb_agg(
        jsonb_build_array(x.pin->>'id',me.revision,
          public.structured_material_v1(p,x.pin->>'type',(x.pin->>'recordId')::uuid))
        order by x.pin->>'id'
      ),'[]'::jsonb) as value
      from jsonb_array_elements(coalesce(t.data->'pins','[]'::jsonb)) as x(pin)
      left join public.structured_analysis_entries me on me.project_id=p and me.session_id=t.session_id and me.id::text=x.pin->>'id' and me.kind='MATERIAL' and not me.archived
      where q.pin ? 'sessionId' and t.session_id<>s
    ) external_basis on q.pin ? 'sessionId' and t.session_id<>s
  ),'[]'::jsonb)
  from public.structured_analysis_entries e
  where e.project_id=p and e.session_id=s and not e.archived and e.kind in ('DM_EVENT','DM_FEATURE','DM_RELATION','DM_THREAD','DM_GROUP','DM_MEMBERSHIP','CKC_PHASE_ASSESSMENT','CKC_ACTIVITY','CKC_CONTROL','POP_DETECTION','POP_COVERAGE_REVIEW','POP_PRIORITY','INTRUSION_LINK') and (e.data ? 'recordPins' or e.data ? 'witnessPins')
)
select encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_array(id,basis) order by id),'[]'::jsonb)::text,'UTF8')),'hex') from inputs
$$;

create or replace function public.structured_judgment_live_v1(p uuid,role text,target uuid) returns jsonb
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
        and x.kind in ('MATERIAL','FINDING','ASSUMPTION','QIC_DIMENSION','ACH_EVIDENCE','SIGNPOST','OBSERVATION','DM_EVENT','DM_FEATURE','DM_RELATION','DM_THREAD','DM_GROUP','DM_MEMBERSHIP','CKC_PHASE_ASSESSMENT','CKC_ACTIVITY','CKC_CONTROL','POP_DETECTION','POP_COVERAGE_REVIEW','POP_PRIORITY','INTRUSION_LINK');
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
