create unique index structured_unique_ach_membership on public.structured_analysis_entries(session_id,(data->>'hypothesisId'))
  where kind='ACH_HYPOTHESIS' and not archived;
create unique index structured_unique_ach_cell on public.structured_analysis_entries(session_id,(data->>'evidenceId'),(data->>'memberId'))
  where kind='ACH_CELL' and not archived;
create unique index structured_unique_ach_assumption on public.structured_analysis_entries(session_id,(data->>'assumptionId'))
  where kind='ACH_ASSUMPTION' and not archived;

create function public.structured_material_signature_v1(p uuid,s uuid,refs jsonb)
returns text language sql stable security invoker set search_path='' as $$
  with selected as materialized (
    select e.id,e.revision,public.structured_material_v1(p,e.data->>'type',(e.data->>'recordId')::uuid) as basis
    from public.structured_analysis_entries e
    where e.project_id=p and e.session_id=s and e.kind='MATERIAL' and not e.archived
      and e.id in (select value::uuid from jsonb_array_elements_text(refs))
  )
  select case when count(*)=jsonb_array_length(refs) and bool_and(basis->>'availability'='AVAILABLE') is not false
    and count(basis)=count(*) then encode(sha256(convert_to(
      coalesce(jsonb_agg(jsonb_build_array(id,revision,basis) order by id),'[]'::jsonb)::text,'UTF8')),'hex') end
  from selected
$$;
revoke all on function public.structured_material_signature_v1(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.structured_material_signature_v1(uuid,uuid,jsonb) to authenticated;

create function public.structured_ach_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  evidence public.structured_analysis_entries%rowtype;
  member public.structured_analysis_entries%rowtype;
  source_assumption public.structured_analysis_entries%rowtype;
  h public.analytic_hypothesis_current_v1%rowtype;
  token text; id_value uuid;
begin
  if m is distinct from 'ACH' then raise exception 'INVALID_METHOD' using errcode='22023';end if;
  if k in ('ACH_HYPOTHESIS','ACH_EVIDENCE') and (
    jsonb_typeof(d->'order') is distinct from 'number' or not coalesce((d->>'order') ~ '^[0-9]{1,5}$' and (d->>'order')::integer<=10000,false)
  ) then raise exception 'INVALID_DISPLAY_ORDER' using errcode='22023';end if;

  if k='ACH_HYPOTHESIS' then
    if not coalesce(public.structured_keys_v1(d,array['hypothesisId','order']),false)
      or (old_data is not null and old_data->>'hypothesisId' is distinct from d->>'hypothesisId')
      then raise exception 'INVALID_HYPOTHESIS_MEMBER' using errcode='22023';end if;
    if old_data is null and (select count(*) from public.structured_analysis_entries
        where project_id=p and session_id=s and kind=k and not archived)>=8
      then raise exception 'ACH_HYPOTHESIS_LIMIT' using errcode='22023';end if;
    select * into h from public.analytic_hypothesis_current_v1
      where project_id=p and hypothesis_id=(d->>'hypothesisId')::uuid;
    if not found or h.status='RETIRED' then raise exception 'HYPOTHESIS_UNAVAILABLE' using errcode='42501';end if;
    return d||jsonb_build_object('hypothesisVersion',h.id,'hypothesisRevision',h.revision,'title',h.title);
  elsif k='ACH_EVIDENCE' then
    if not coalesce(public.structured_keys_v1(d,array['statement','rationale','diagnosticity','diagnosticRationale','material','order']),false)
      or not public.structured_text_v1(d,'statement',8,3000)
      or not public.structured_text_v1(d,'rationale',10,2000)
      or not public.structured_text_v1(d,'diagnosticRationale',0,2000)
      or not coalesce(d->>'diagnosticity' in ('NOT_ASSESSED','LOW','MEDIUM','HIGH'),false)
      or (d->>'diagnosticity'<>'NOT_ASSESSED' and not public.structured_text_v1(d,'diagnosticRationale',10,2000))
      or not public.structured_ids_v1(p,s,d->'material',array['MATERIAL','FINDING'])
      or jsonb_array_length(d->'material') not between 1 and 12
      then raise exception 'INVALID_EVIDENCE' using errcode='22023';end if;
    if old_data is null and (select count(*) from public.structured_analysis_entries
        where project_id=p and session_id=s and kind=k and not archived)>=40
      then raise exception 'ACH_EVIDENCE_LIMIT' using errcode='22023';end if;
    select coalesce(jsonb_agg(e.id order by e.id),'[]'::jsonb),coalesce(jsonb_agg(jsonb_build_array(e.id,e.revision) order by e.id),'[]'::jsonb)
      into evidence.data,member.data
    from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and not e.archived
      and e.id in (select value::uuid from jsonb_array_elements_text(d->'material')) and e.kind='MATERIAL';
    token:=public.structured_material_signature_v1(p,s,evidence.data);
    if token is null then raise exception 'EVIDENCE_MATERIAL_UNAVAILABLE' using errcode='40001';end if;
    return d||jsonb_build_object('materialToken',token,'materialIds',evidence.data,'materialRevisions',member.data,
      'findingRevisions',coalesce((select jsonb_agg(jsonb_build_array(e.id,e.revision) order by e.id)
        from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and not e.archived and e.kind='FINDING'
          and e.id in (select value::uuid from jsonb_array_elements_text(d->'material'))),'[]'::jsonb));
  elsif k='ACH_CELL' then
    if not coalesce(public.structured_keys_v1(d,array['evidenceId','memberId','state','rationale']),false)
      or not coalesce(d->>'state' in ('CONSISTENT','INCONSISTENT','NEUTRAL','NOT_ASSESSED'),false)
      or not public.structured_text_v1(d,'rationale',10,2000)
      or (old_data is not null and (old_data->>'memberId' is distinct from d->>'memberId'
        or old_data->>'evidenceId' is distinct from d->>'evidenceId'))
      then raise exception 'INVALID_CELL' using errcode='22023';end if;
    select * into evidence from public.structured_analysis_entries
      where project_id=p and session_id=s and id=(d->>'evidenceId')::uuid and kind='ACH_EVIDENCE' and not archived;
    select * into member from public.structured_analysis_entries
      where project_id=p and session_id=s and id=(d->>'memberId')::uuid and kind='ACH_HYPOTHESIS' and not archived;
    if evidence.id is null or member.id is null then raise exception 'INVALID_MATRIX_MEMBERSHIP' using errcode='42501';end if;
    select * into h from public.analytic_hypothesis_current_v1 where project_id=p and hypothesis_id=(member.data->>'hypothesisId')::uuid;
    if h.id is null or h.status='RETIRED' then raise exception 'HYPOTHESIS_RETIRED_OR_UNAVAILABLE' using errcode='42501';end if;
    if (member.data->>'hypothesisVersion')::uuid is distinct from h.id
      or evidence.data->>'materialToken' is distinct from public.structured_material_signature_v1(p,s,evidence.data->'materialIds')
      or exists(select 1 from jsonb_array_elements(evidence.data->'findingRevisions') f
        where not exists(select 1 from public.structured_analysis_entries e
          where e.project_id=p and e.session_id=s and e.id=(f->>0)::uuid and not e.archived and e.revision=(f->>1)::integer))
      then raise exception 'REVIEW_EVIDENCE_OR_HYPOTHESIS' using errcode='40001';end if;
    return d||jsonb_build_object('hypothesisId',h.hypothesis_id,'hypothesisVersion',h.id,
      'evidenceRevision',evidence.revision,'materialToken',evidence.data->>'materialToken');
  elsif k='ACH_ASSUMPTION' then
    if not coalesce(public.structured_keys_v1(d,array['assumptionId','rationale']),false)
      or not public.structured_text_v1(d,'rationale',10,2000)
      then raise exception 'INVALID_ASSUMPTION_BASIS' using errcode='22023';end if;
    id_value:=(d->>'assumptionId')::uuid;
    select * into source_assumption from public.structured_analysis_entries
      where project_id=p and id=id_value and kind='ASSUMPTION' and not archived;
    if not found then raise exception 'ASSUMPTION_UNAVAILABLE' using errcode='42501';end if;
    return d||jsonb_build_object('assumptionRevision',source_assumption.revision,'targetSession',source_assumption.session_id);
  end if;
  raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
end
$$;
revoke all on function public.structured_ach_entry_v1(uuid,uuid,text,text,jsonb,jsonb) from public,anon,authenticated;

create view public.structured_ach_dependencies_v1 with (security_invoker=true) as
select e.project_id,e.session_id,e.id,e.kind,
  case e.kind
    when 'ACH_HYPOTHESIS' then e.data->>'hypothesisVersion' is distinct from h.id::text or h.status='RETIRED'
    when 'ACH_EVIDENCE' then e.data->>'materialToken' is distinct from public.structured_material_signature_v1(e.project_id,e.session_id,e.data->'materialIds')
      or exists(select 1 from jsonb_array_elements(e.data->'findingRevisions') f
        where not exists(select 1 from public.structured_analysis_entries x
          where x.project_id=e.project_id and x.session_id=e.session_id and x.id=(f->>0)::uuid and not x.archived and x.revision=(f->>1)::integer))
    when 'ACH_ASSUMPTION' then e.data->>'assumptionRevision' is distinct from a.revision::text or a.data->>'status'='INVALIDATED'
  end as review_required
from public.structured_analysis_entries e
left join public.analytic_hypothesis_current_v1 h on h.project_id=e.project_id and h.hypothesis_id=(e.data->>'hypothesisId')::uuid
left join public.structured_analysis_entries a on a.project_id=e.project_id and a.id=(e.data->>'assumptionId')::uuid and not a.archived
where e.kind in ('ACH_HYPOTHESIS','ACH_EVIDENCE','ACH_ASSUMPTION') and not e.archived;
revoke all on public.structured_ach_dependencies_v1 from public,anon,authenticated;
grant select on public.structured_ach_dependencies_v1 to authenticated;
