create index structured_observation_history on public.structured_analysis_entries(
  session_id,(data->>'signpostId'),revision desc) where kind='OBSERVATION';

create function public.structured_isc_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  signpost public.structured_analysis_entries%rowtype;
  hypothesis uuid; version_id uuid; assumption uuid; assumption_rev integer;
  start_on date; end_on date; occurred_on date; basis text;
begin
  if m is distinct from 'ISC' then raise exception 'INVALID_METHOD' using errcode='22023';end if;
  if k='SIGNPOST' then
    if not coalesce(public.structured_keys_v1(d,array['title','description','baseline','expected','trigger','monitoring',
      'window','implications','alternatives','reviewOn','hypothesisId','assumptionId']),false)
      or not public.structured_text_v1(d,'title',3,160)
      or not public.structured_text_v1(d,'description',5,3000)
      or not public.structured_text_v1(d,'trigger',10,2000)
      or not public.structured_text_v1(d,'baseline',0,2000)
      or not public.structured_text_v1(d,'expected',0,2000)
      or not public.structured_text_v1(d,'window',0,2000)
      or not public.structured_text_v1(d,'implications',0,2000)
      or not public.structured_text_v1(d,'alternatives',0,2000)
      or not public.structured_ids_v1(p,s,d->'monitoring',array['MATERIAL'])
      then raise exception 'INVALID_SIGNPOST' using errcode='22023';end if;
    if old_data is null and (select count(*) from public.structured_analysis_entries
      where project_id=p and session_id=s and kind=k and not archived)>=100
      then raise exception 'SIGNPOST_LIMIT' using errcode='22023';end if;
    perform (d->>'reviewOn')::date;
    hypothesis:=(d->>'hypothesisId')::uuid;
    assumption:=(d->>'assumptionId')::uuid;
    if hypothesis is not null then
      select h.id into version_id from public.analytic_hypothesis_current_v1 h where h.project_id=p and h.hypothesis_id=hypothesis;
      if version_id is null then raise exception 'HYPOTHESIS_UNAVAILABLE' using errcode='42501';end if;
    end if;
    if assumption is not null then
      select e.revision into assumption_rev from public.structured_analysis_entries e
        where e.project_id=p and e.id=assumption and e.kind='ASSUMPTION' and not e.archived;
      if assumption_rev is null then raise exception 'ASSUMPTION_UNAVAILABLE' using errcode='42501';end if;
    end if;
    basis:=public.structured_material_signature_v1(p,s,d->'monitoring');
    if basis is null then raise exception 'MONITORING_SOURCE_UNAVAILABLE' using errcode='40001';end if;
    return d||jsonb_build_object('hypothesisVersion',version_id,'assumptionRevision',assumption_rev,'monitoringToken',basis);
  elsif k='OBSERVATION' then
    if old_data is not null or not coalesce(public.structured_keys_v1(d,array['signpostId','observedOn','from','through','observed',
        'coverage','coverageNotes','state','triggerState','rationale','implications','material']),false)
      or not public.structured_text_v1(d,'observed',5,3000)
      or not public.structured_text_v1(d,'coverageNotes',10,2000)
      or not public.structured_text_v1(d,'rationale',10,2000)
      or not public.structured_text_v1(d,'implications',0,2000)
      or not coalesce(d->>'coverage' in ('ADEQUATE','PARTIAL','INADEQUATE','UNKNOWN'),false)
      or not coalesce(d->>'state' in ('OBSERVED','PARTIALLY_OBSERVED','NOT_OBSERVED','UNKNOWN'),false)
      or not coalesce(d->>'triggerState' in ('MET','PARTIAL','NOT_MET','UNKNOWN'),false)
      or not public.structured_ids_v1(p,s,d->'material',array['MATERIAL'])
      then raise exception 'INVALID_OBSERVATION' using errcode='22023';end if;
    select * into signpost from public.structured_analysis_entries e
      where e.project_id=p and e.session_id=s and e.id=(d->>'signpostId')::uuid and e.kind='SIGNPOST' and not e.archived;
    if not found then raise exception 'SIGNPOST_UNAVAILABLE' using errcode='42501';end if;
    start_on:=(d->>'from')::date; end_on:=(d->>'through')::date; occurred_on:=(d->>'observedOn')::date;
    if (start_on is null)<>(end_on is null) or start_on>end_on or (start_on is null and occurred_on is null)
      or (occurred_on is not null and start_on is not null and occurred_on not between start_on and end_on)
      then raise exception 'INVALID_OBSERVATION_WINDOW' using errcode='22023';end if;
    if (d->>'state'='NOT_OBSERVED' or d->>'triggerState'='NOT_MET') and
      (d->>'coverage'<>'ADEQUATE' or start_on is null or jsonb_array_length(signpost.data->'monitoring')=0
        or public.structured_material_signature_v1(p,s,signpost.data->'monitoring') is null)
      then raise exception 'ADEQUATE_DOCUMENTED_COVERAGE_REQUIRED' using errcode='22023';end if;
    basis:=public.structured_material_signature_v1(p,s,d->'material');
    if basis is null then raise exception 'OBSERVATION_MATERIAL_UNAVAILABLE' using errcode='40001';end if;
    return d||jsonb_build_object('signpostRevision',signpost.revision,'materialToken',basis,'recordedBy',auth.uid());
  end if;
  raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
end
$$;

create function public.structured_convert_signpost_v1(p uuid,target uuid,expected integer,question text,d jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare r uuid; rev integer;
begin
  target:=public.structured_create_target_session_v1(p,target,expected,'ISC',d->>'title',question);
  select s.revision into rev from public.structured_analysis_sessions s where s.id=target;
  select x.entry_id into r from public.structured_save_v1(p,target,rev,gen_random_uuid(),
    jsonb_build_object('op','ENTRY','kind','SIGNPOST','data',jsonb_build_object(
      'title',d->>'title','description',d->>'statement','baseline','','expected','','trigger',d->>'test','monitoring','[]'::jsonb,
      'window','','implications',d->>'rationale','alternatives','','reviewOn',null,'hypothesisId',null,'assumptionId',null))) x;
  return jsonb_build_object('sessionId',target,'recordId',r);
end
$$;

create view public.structured_signpost_dependencies_v1 with (security_invoker=true) as
select e.project_id,e.session_id,e.id,
  ((e.data->>'reviewOn')::date<=current_date) is true as overdue,
  (e.data->>'hypothesisId' is not null and e.data->>'hypothesisVersion' is distinct from h.id::text)
   or (e.data->>'assumptionId' is not null and e.data->>'assumptionRevision' is distinct from a.revision::text)
   or e.data->>'monitoringToken' is distinct from public.structured_material_signature_v1(e.project_id,e.session_id,e.data->'monitoring')
   as review_required
from public.structured_analysis_entries e
left join public.analytic_hypothesis_current_v1 h on h.project_id=e.project_id and h.hypothesis_id=(e.data->>'hypothesisId')::uuid
left join public.structured_analysis_entries a on a.project_id=e.project_id and a.id=(e.data->>'assumptionId')::uuid and not a.archived
where e.kind='SIGNPOST' and not e.archived;

revoke all on function public.structured_isc_entry_v1(uuid,uuid,text,text,jsonb,jsonb),
  public.structured_convert_signpost_v1(uuid,uuid,integer,text,jsonb) from public,anon,authenticated;
revoke all on public.structured_signpost_dependencies_v1 from public,anon,authenticated;
grant select on public.structured_signpost_dependencies_v1 to authenticated;
