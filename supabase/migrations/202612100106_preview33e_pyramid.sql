-- Detection target classification and independent coverage / priority assessments.
-- All writes use structured_save_v1. No new table or public write grant.
create function public.structured_pyramid_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare refs jsonb:='[]';pins jsonb;v text;allowed text[];fields text[];target text;target_kind text;target_type text;subtype text;tier text;child jsonb;parent public.structured_analysis_entries%rowtype;parent_refs jsonb;life text;cov text;tele text;res text;conf text;
 common text[]:=array['title','rationale','limitations','supporting','contradicting','gaps'];
 evidence text[]:=array['SOURCE','ANNOTATION','SOURCE_CLAIM','SOURCE_CLAIM_ASSERTION','EVIDENCE','TIMELINE_EVENT','RESEARCH_NOTE','BEHAVIOR_ASSESSMENT'];
 telemetry text[]:=array['SOURCE','ANNOTATION','SOURCE_CLAIM_ASSERTION','EVIDENCE','TIMELINE_EVENT','RESEARCH_NOTE'];
begin
 if m is distinct from 'POP' or k not in ('POP_DETECTION','POP_COVERAGE_REVIEW','POP_PRIORITY') then raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';end if;
 if not coalesce(public.structured_keys_v1(d,common||case k when 'POP_DETECTION' then array['targetKind','targetId','targetDefinition','classificationRationale','confidence','falsePositives','requiredTelemetry','reviewOn'] when 'POP_COVERAGE_REVIEW' then array['detectionId','lifecycle','coverage','scope','telemetryStatus','availableTelemetry','missingTelemetry','testOn','testScope','testResult','testEvidence','reviewOn'] else array['detectionId','friction','relevance','effort','priority','reviewOn'] end),false)
  or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'rationale',10,2000) or not public.structured_text_v1(d,'limitations',0,1000)
  or not (d->'reviewOn'='null'::jsonb or coalesce(d->>'reviewOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and public.structured_diamond_time_v1(d->'reviewOn'),false))
 then raise exception 'INVALID_PYRAMID_RECORD' using errcode='22023';end if;
 fields:=array['supporting','contradicting','gaps']||case when k='POP_COVERAGE_REVIEW' then array['testEvidence'] else array[]::text[] end;
 foreach v in array fields loop
  if jsonb_typeof(d->v) is distinct from 'array' or jsonb_array_length(d->v)>8 or not public.structured_ids_v1(p,s,d->v,array['MATERIAL']) then raise exception 'INVALID_PYRAMID_REFERENCE' using errcode='22023';end if;
  allowed:=case v when 'supporting' then evidence when 'contradicting' then evidence when 'gaps' then array['INFORMATION_GAP'] else telemetry end;
  if exists(select 1 from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.id::text in (select value from jsonb_array_elements_text(d->v)) and not coalesce(e.data->>'type'=any(allowed),false)) then raise exception 'PYRAMID_REFERENCE_ROLE' using errcode='22023';end if;
  refs:=refs||(d->v);
 end loop;
 if k='POP_DETECTION' then
  target:=d->>'targetId';target_kind:=d->>'targetKind';conf:=d->>'confidence';
  if not coalesce(target_kind in ('HASH','IP','DOMAIN','NETWORK_ARTIFACT','HOST_ARTIFACT','TOOL','BEHAVIOR'),false)
   or jsonb_typeof(d->'targetId') is distinct from 'string' or not public.structured_text_v1(d,'targetDefinition',10,2000) or not public.structured_text_v1(d,'classificationRationale',10,2000)
   or not public.structured_text_v1(d,'falsePositives',0,2000) or not public.structured_text_v1(d,'requiredTelemetry',10,2000)
   or not (d->'confidence'='null'::jsonb or coalesce(conf in ('LOW','MODERATE','HIGH'),false)) or jsonb_array_length(d->'supporting')=0
   or (old_data is not null and (old_data->>'targetKind' is distinct from target_kind or old_data->>'targetId' is distinct from target))
   then raise exception 'INVALID_DETECTION_TARGET' using errcode='22023';end if;
  select e.data->>'type' into target_type from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.id::text=target and e.kind='MATERIAL' and not e.archived;
  if not found then raise exception 'PYRAMID_TARGET_UNAVAILABLE' using errcode='42501';end if;
  if target_type='INDICATOR' then
   select i.type::text into subtype from public.indicators i join public.structured_analysis_entries e on e.project_id=i.project_id and e.data->>'recordId'=i.id::text where i.project_id=p and e.session_id=s and e.id::text=target;
   if not found then raise exception 'PYRAMID_INDICATOR_UNAVAILABLE' using errcode='42501';end if;
  end if;
  if not coalesce(case target_kind when 'HASH' then target_type='INDICATOR' and subtype='HASH' when 'IP' then target_type='INDICATOR' and subtype='IP' when 'DOMAIN' then target_type='INDICATOR' and subtype='DOMAIN'
   when 'NETWORK_ARTIFACT' then target_type in ('EVIDENCE','BEHAVIOR_ASSESSMENT') or (target_type='INDICATOR' and subtype in ('URL','EMAIL'))
   when 'HOST_ARTIFACT' then target_type in ('EVIDENCE','BEHAVIOR_ASSESSMENT') or (target_type='INDICATOR' and subtype in ('FILE','REGISTRY'))
   when 'TOOL' then target_type in ('MALWARE','EVIDENCE','SOURCE','ANNOTATION','RESEARCH_NOTE')
   when 'BEHAVIOR' then target_type in ('MITRE','BEHAVIOR_ASSESSMENT') else false end,false) then raise exception 'PYRAMID_TARGET_KIND_MISMATCH' using errcode='22023';end if;
  tier:=case target_kind when 'NETWORK_ARTIFACT' then 'ARTIFACTS' when 'HOST_ARTIFACT' then 'ARTIFACTS' when 'TOOL' then 'TOOLS' when 'BEHAVIOR' then 'TTP' else target_kind end;
  refs:=refs||jsonb_build_array(target);
  if old_data is null and (select count(*) from public.structured_analysis_entries where project_id=p and session_id=s and kind=k and not archived)>=200 then raise exception 'PYRAMID_DETECTION_LIMIT' using errcode='22023';end if;
 else
  target:=d->>'detectionId';
  if jsonb_typeof(d->'detectionId') is distinct from 'string' or (old_data is not null and old_data->>'detectionId' is distinct from target) then raise exception 'PYRAMID_DETECTION_IDENTITY' using errcode='22023';end if;
  child:=public.structured_diamond_record_pin_v1(p,s,target,array['POP_DETECTION']);
  select * into parent from public.structured_analysis_entries where project_id=p and session_id=s and kind='POP_DETECTION' and not archived and id::text=target;
  parent_refs:=(parent.data->'supporting')||(parent.data->'contradicting')||(parent.data->'gaps')||jsonb_build_array(parent.data->>'targetId');
  if public.structured_diamond_pins_v1(p,s,parent_refs) is distinct from parent.data->'pins' then raise exception 'PYRAMID_REVIEW_DETECTION_FIRST' using errcode='40001';end if;
  if k='POP_COVERAGE_REVIEW' then
   life:=d->>'lifecycle';cov:=d->>'coverage';tele:=d->>'telemetryStatus';res:=d->>'testResult';
   if not coalesce(life in ('PROPOSED','IMPLEMENTED','TEST_PENDING','TESTED'),false) or not coalesce(cov in ('UNKNOWN','GAP','PARTIAL','VERIFIED'),false) or not coalesce(tele in ('UNKNOWN','MISSING','PARTIAL','ADEQUATE'),false)
    or not public.structured_text_v1(d,'scope',10,2000) or not public.structured_text_v1(d,'availableTelemetry',0,2000) or not public.structured_text_v1(d,'missingTelemetry',0,2000) or not public.structured_text_v1(d,'testScope',0,2000)
    then raise exception 'INVALID_PYRAMID_COVERAGE' using errcode='22023';end if;
   if (life<>'PROPOSED' or tele<>'UNKNOWN') and jsonb_array_length(d->'supporting')=0 then raise exception 'PYRAMID_COVERAGE_REQUIRES_EVIDENCE' using errcode='22023';end if;
   if (tele='ADEQUATE' and (not public.structured_text_v1(d,'availableTelemetry',10,2000) or d->>'missingTelemetry'<>'')) or (tele in ('MISSING','PARTIAL') and not public.structured_text_v1(d,'missingTelemetry',10,2000)) or (tele='PARTIAL' and not public.structured_text_v1(d,'availableTelemetry',10,2000)) then raise exception 'PYRAMID_TELEMETRY_SCOPE' using errcode='22023';end if;
   if life='TESTED' then
    if not coalesce(res in ('PASS','PARTIAL','FAIL'),false) or not coalesce(d->>'testOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and public.structured_diamond_time_v1(d->'testOn'),false) or not public.structured_text_v1(d,'testScope',10,2000) or jsonb_array_length(d->'testEvidence')=0 then raise exception 'PYRAMID_TEST_REQUIRES_PROOF' using errcode='22023';end if;
   elsif d->'testOn' is distinct from 'null'::jsonb or d->'testResult' is distinct from 'null'::jsonb or d->>'testScope'<>'' or jsonb_array_length(d->'testEvidence')<>0 then raise exception 'PYRAMID_UNTESTED_CONTROL' using errcode='22023';end if;
   if (cov='VERIFIED' and (life<>'TESTED' or res is distinct from 'PASS' or tele<>'ADEQUATE')) or (cov='PARTIAL' and (life='PROPOSED' or jsonb_array_length(d->'supporting')=0)) or (cov='GAP' and jsonb_array_length(d->'supporting')=0) then raise exception 'PYRAMID_COVERAGE_REQUIRES_PROOF' using errcode='22023';end if;
  else
   foreach v in array array['friction','relevance','effort','priority'] loop
    if not coalesce(d->>v in ('UNKNOWN','LOW','MODERATE','HIGH'),false) then raise exception 'INVALID_PYRAMID_PRIORITY' using errcode='22023';end if;
   end loop;
   if d->>'priority'<>'UNKNOWN' and jsonb_array_length(d->'supporting')=0 then raise exception 'PYRAMID_PRIORITY_REQUIRES_BASIS' using errcode='22023';end if;
  end if;
 end if;
 if jsonb_array_length(refs)>16 or (select count(distinct value) from jsonb_array_elements_text(refs))<>jsonb_array_length(refs) then raise exception 'PYRAMID_REFERENCE_LIMIT_OR_DUPLICATE' using errcode='22023';end if;
 pins:=public.structured_diamond_pins_v1(p,s,refs);
 return d||jsonb_build_object('pins',pins)||case when k='POP_DETECTION' then jsonb_build_object('tier',tier,'indicatorType',subtype) else jsonb_build_object('recordPins',jsonb_build_array(child)) end;
end $$;
revoke all on function public.structured_pyramid_entry_v1(uuid,uuid,text,text,jsonb,jsonb) from public,anon,authenticated;

create or replace function public.structured_method_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare handler text; result jsonb;
begin
  handler:=case m when 'SB' then 'structured_sb_kac_entry_v1' when 'KAC' then 'structured_sb_kac_entry_v1'
    when 'QIC' then 'structured_qic_entry_v1' when 'ACH' then 'structured_ach_entry_v1'
    when 'ISC' then 'structured_isc_entry_v1' when 'CKC' then 'structured_kill_chain_entry_v1' when 'POP' then 'structured_pyramid_entry_v1' when 'DM' then case when k in ('DM_EVENT','DM_FEATURE') then 'structured_diamond_entry_v1' else 'structured_diamond_network_entry_v1' end end;
  if handler is null or to_regprocedure('public.'||handler||'(uuid,uuid,text,text,jsonb,jsonb)') is null then
    raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
  end if;
  execute format('select public.%I($1,$2,$3,$4,$5,$6)',handler) into result using p,s,m,k,d,old_data;
  return result;
end
$$;

create unique index structured_pyramid_assessment_unique on public.structured_analysis_entries(session_id,kind,(data->>'detectionId')) where kind in ('POP_COVERAGE_REVIEW','POP_PRIORITY') and not archived;
create index structured_pyramid_detection_idx on public.structured_analysis_entries(project_id,session_id,kind) where kind='POP_DETECTION' and not archived;
create function public.structured_pyramid_archive_guard_v1() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.kind='POP_DETECTION' and not old.archived and new.archived and exists(select 1 from public.structured_analysis_entries e where e.project_id=old.project_id and e.session_id=old.session_id and not e.archived and e.kind in ('POP_COVERAGE_REVIEW','POP_PRIORITY') and e.data->>'detectionId'=old.id::text) then raise exception 'PYRAMID_ARCHIVE_ASSESSMENTS_FIRST' using errcode='22023';end if;
 return new;
end $$;
revoke all on function public.structured_pyramid_archive_guard_v1() from public,anon,authenticated;
create trigger structured_pyramid_archive_guard before update on public.structured_analysis_entries for each row execute function public.structured_pyramid_archive_guard_v1();
