create unique index structured_unique_idea_conversion on public.structured_analysis_entries(
  session_id,(data->>'originId'),(data->>'targetType')) where kind='CONVERSION';

create function public.structured_create_target_session_v1(p uuid,target uuid,expected integer,m text,session_title text,question text)
returns uuid language plpgsql set search_path='' as $$
declare result uuid;
begin
  if target is not null then
    select s.id into result from public.structured_analysis_sessions s
      where s.project_id=p and s.id=target and s.method=m and s.status<>'ARCHIVED' and s.revision=expected for update;
    if result is null then raise exception 'TARGET_CHANGED_OR_UNAVAILABLE' using errcode='40001'; end if;
    return result;
  end if;
  select r.session_id into result from public.structured_save_v1(p,null,null,gen_random_uuid(),
    jsonb_build_object('op','CREATE','data',jsonb_build_object('method',m,'title',session_title,'question',question,
      'questionId',null,'objective','','scope','','limitations','','status','DRAFT','reviewOn',null))) r;
  return result;
end
$$;

create function public.structured_sb_kac_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  idea public.structured_analysis_entries%rowtype;
  destination text; target uuid; target_revision integer; converted uuid;
  target_question text; target_session_title text; actor uuid:=auth.uid();
  hyp uuid; hyp_version uuid; ans uuid; ans_revision integer; current_scope text; result jsonb;
begin
  if m='SB' and k='IDEA' then
    if not coalesce(public.structured_keys_v1(d,array['statement','category','group','rationale','status','evaluation','order','material','related']),false)
      or not public.structured_text_v1(d,'statement',3,3000)
      or not public.structured_text_v1(d,'group',0,120)
      or not public.structured_text_v1(d,'rationale',0,2000)
      or not public.structured_text_v1(d,'evaluation',0,2000)
      or not coalesce(d->>'category' in ('ALTERNATIVE_EXPLANATION','ASSUMPTION','UNKNOWN','COLLECTION_IDEA','EXPECTED_DEVELOPMENT','POTENTIAL_CONCLUSION','OTHER'),false)
      or not coalesce(d->>'status' in ('UNREVIEWED','RETAINED','DEFERRED','DISCARDED'),false)
      or (d->>'status'<>'UNREVIEWED' and not public.structured_text_v1(d,'evaluation',10,2000))
      or jsonb_typeof(d->'order') is distinct from 'number' or not coalesce((d->>'order') ~ '^[0-9]{1,5}$' and (d->>'order')::integer<=10000,false)
      or not public.structured_ids_v1(p,s,d->'material',array['MATERIAL'])
      or not public.structured_ids_v1(p,s,d->'related',array['IDEA'])
      then raise exception 'INVALID_IDEA' using errcode='22023'; end if;
    return d;
  elsif m='KAC' and k='ASSUMPTION' then
    if not coalesce(public.structured_keys_v1(d,array['statement','rationale','necessity','criticality','status','supporting','contradicting',
      'invalidating','impact','plan','reviewOn','hypothesisId','relatedSessionId']),false)
      or not public.structured_text_v1(d,'statement',5,3000)
      or not public.structured_text_v1(d,'rationale',10,2000)
      or not public.structured_text_v1(d,'invalidating',0,2000) or not public.structured_text_v1(d,'impact',0,2000)
      or not public.structured_text_v1(d,'plan',0,2000)
      or not coalesce(d->>'necessity' in ('ESSENTIAL','CONTRIBUTING','NONESSENTIAL','UNKNOWN'),false)
      or not coalesce(d->>'criticality' in ('LOW','MEDIUM','HIGH','CRITICAL'),false)
      or not coalesce(d->>'status' in ('UNTESTED','SUPPORTED','CHALLENGED','INVALIDATED'),false)
      or not public.structured_ids_v1(p,s,d->'supporting',array['MATERIAL'])
      or not public.structured_ids_v1(p,s,d->'contradicting',array['MATERIAL'])
      then raise exception 'INVALID_ASSUMPTION' using errcode='22023'; end if;
    perform (d->>'reviewOn')::date;
    hyp:=(d->>'hypothesisId')::uuid;
    ans:=(d->>'relatedSessionId')::uuid;
    if hyp is not null then
      select h.id into hyp_version from public.analytic_hypothesis_current_v1 h where h.project_id=p and h.hypothesis_id=hyp;
      if hyp_version is null then raise exception 'UNAVAILABLE_HYPOTHESIS' using errcode='42501';end if;
    end if;
    if ans is not null then
      select x.revision into ans_revision from public.structured_analysis_sessions x where x.project_id=p and x.id=ans and x.id<>s;
      if ans_revision is null then raise exception 'UNAVAILABLE_SESSION' using errcode='42501';end if;
    end if;
    return d||jsonb_build_object('hypothesisVersion',hyp_version,'sessionRevision',ans_revision);
  elsif m='SB' and k='CONVERSION' then
    if old_data is not null or not coalesce(public.structured_keys_v1(d,array['originId','targetType','statement','title','test','rationale','targetSession','targetExpected']),false)
      or not public.structured_text_v1(d,'statement',5,3000)
      or not public.structured_text_v1(d,'title',0,160)
      or not public.structured_text_v1(d,'test',0,2000)
      or not public.structured_text_v1(d,'rationale',10,2000)
      then raise exception 'INVALID_CONVERSION' using errcode='22023'; end if;
    select * into idea from public.structured_analysis_entries e
      where e.project_id=p and e.session_id=s and e.id=(d->>'originId')::uuid and e.kind='IDEA' and not e.archived;
    if not found then raise exception 'IDEA_UNAVAILABLE' using errcode='42501'; end if;
    destination:=case idea.data->>'category'
      when 'ALTERNATIVE_EXPLANATION' then 'HYPOTHESIS' when 'ASSUMPTION' then 'KAC'
      when 'UNKNOWN' then 'INFORMATION_GAP' when 'COLLECTION_IDEA' then 'COLLECTION_REQUIREMENT'
      when 'EXPECTED_DEVELOPMENT' then 'ISC' when 'POTENTIAL_CONCLUSION' then 'JUDGMENT' end;
    if destination is null or destination is distinct from d->>'targetType' then raise exception 'INVALID_CONVERSION_TARGET' using errcode='22023'; end if;
    target:=(d->>'targetSession')::uuid;
    target_revision:=(d->>'targetExpected')::integer;
    target_session_title:=d->>'title';
    select x.question,x.scope into target_question,current_scope from public.structured_analysis_sessions x where x.id=s;
    if destination='HYPOTHESIS' then
      select x.hypothesis_id into converted from public.save_analytic_hypothesis_v1(
        p,null,d->>'title',d->>'statement',d->>'test','OPEN',d->>'rationale',null,gen_random_uuid()) x;
    elsif destination='INFORMATION_GAP' then
      insert into public.investigation_information_gaps(project_id,description,created_by)
        values(p,d->>'statement',actor) returning id into converted;
    elsif destination='COLLECTION_REQUIREMENT' then
      insert into public.collection_requirements(project_id,requirement,rationale,created_by)
        values(p,d->>'statement',d->>'rationale',actor) returning id into converted;
    elsif destination='KAC' then
      target:=public.structured_create_target_session_v1(p,target,target_revision,'KAC',target_session_title,target_question);
      select x.revision into target_revision from public.structured_analysis_sessions x where x.id=target;
      select x.entry_id into converted from public.structured_save_v1(p,target,target_revision,gen_random_uuid(),
        jsonb_build_object('op','ENTRY','kind','ASSUMPTION','data',jsonb_build_object(
        'statement',d->>'statement','rationale',d->>'rationale','necessity','UNKNOWN','criticality','MEDIUM','status','UNTESTED',
        'supporting','[]'::jsonb,'contradicting','[]'::jsonb,'invalidating','','impact','','plan',d->>'test',
        'reviewOn',null,'hypothesisId',null,'relatedSessionId',s))) x;
    elsif destination='ISC' and to_regprocedure('public.structured_convert_signpost_v1(uuid,uuid,integer,text,jsonb)') is not null then
      execute 'select public.structured_convert_signpost_v1($1,$2,$3,$4,$5)' into result using p,target,target_revision,target_question,d;
      target:=(result->>'sessionId')::uuid; converted:=(result->>'recordId')::uuid;
    elsif destination='JUDGMENT' and to_regprocedure('public.structured_convert_judgment_v1(uuid,uuid,text,jsonb)') is not null then
      execute 'select public.structured_convert_judgment_v1($1,$2,$3,$4)' into converted using p,s,target_question,d;
    else raise exception 'CONVERSION_TARGET_UNAVAILABLE' using errcode='22023';
    end if;
    return jsonb_build_object('originId',idea.id,'originRevision',idea.revision,'targetType',destination,
      'targetSession',target,'recordId',converted,'reason',d->>'rationale','scope',current_scope);
  end if;
  raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
end
$$;
revoke all on function public.structured_sb_kac_entry_v1(uuid,uuid,text,text,jsonb,jsonb),
  public.structured_create_target_session_v1(uuid,uuid,integer,text,text,text) from public,anon,authenticated;

create view public.structured_assumption_dependencies_v1 with (security_invoker=true) as
select e.project_id,e.session_id,e.id,e.data,
  (e.data->>'hypothesisId' is not null and e.data->>'hypothesisVersion' is distinct from h.id::text)
   or (e.data->>'relatedSessionId' is not null and e.data->>'sessionRevision' is distinct from s.revision::text)
   or (e.data->>'reviewOn' is not null and (e.data->>'reviewOn')::date<=current_date) as review_required
from public.structured_analysis_entries e
left join public.analytic_hypothesis_current_v1 h on h.project_id=e.project_id and h.hypothesis_id=(e.data->>'hypothesisId')::uuid
left join public.structured_analysis_sessions s on s.project_id=e.project_id and s.id=(e.data->>'relatedSessionId')::uuid
where e.kind='ASSUMPTION' and not e.archived;
revoke all on public.structured_assumption_dependencies_v1 from public,anon,authenticated;
grant select on public.structured_assumption_dependencies_v1 to authenticated;
