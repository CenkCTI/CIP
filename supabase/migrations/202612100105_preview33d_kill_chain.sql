-- Independent phase assessments, activities and analyst-recorded defensive controls.
-- Preserve the owner-checked canonical RPC, revision journal and existing RLS.
create function public.structured_kill_chain_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare refs jsonb:='[]'; pins jsonb; times jsonb:='[]'; v text; allowed text[]; pin jsonb; tr public.timeline_events%rowtype; a text; b text; fields text[]; conf text; state text; life text; cov text; result text;
 common text[]:=array['title','phase','rationale','limitations','supporting','contradicting','gaps','context'];
 evidence text[]:=array['SOURCE','ANNOTATION','SOURCE_CLAIM','SOURCE_CLAIM_ASSERTION','EVIDENCE','TIMELINE_EVENT','RESEARCH_NOTE','BEHAVIOR_ASSESSMENT'];
 telemetry text[]:=array['SOURCE','ANNOTATION','SOURCE_CLAIM_ASSERTION','EVIDENCE','TIMELINE_EVENT','RESEARCH_NOTE'];
begin
 if m is distinct from 'CKC' or k not in ('CKC_PHASE_ASSESSMENT','CKC_ACTIVITY','CKC_CONTROL') then raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';end if;
 if not coalesce(public.structured_keys_v1(d,common||case k when 'CKC_PHASE_ASSESSMENT' then array['status','confidence','observedFrom','observedThrough','coverage','telemetry','telemetryEvidence'] when 'CKC_ACTIVITY' then array['status','confidence','from','through'] else array['action','lifecycle','coverage','scope','telemetry','testOn','testScope','testResult','testEvidence'] end),false)
  or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'rationale',10,2000) or not public.structured_text_v1(d,'limitations',0,1000)
  or not coalesce(d->>'phase' in ('RECONNAISSANCE','WEAPONIZATION','DELIVERY','EXPLOITATION','INSTALLATION','COMMAND_AND_CONTROL','ACTIONS_ON_OBJECTIVES'),false)
  or (old_data is not null and old_data->>'phase' is distinct from d->>'phase')
 then raise exception 'INVALID_KILL_CHAIN_RECORD' using errcode='22023';end if;
 fields:=array['supporting','contradicting','gaps','context']||case k when 'CKC_PHASE_ASSESSMENT' then array['telemetryEvidence'] when 'CKC_CONTROL' then array['testEvidence'] else array[]::text[] end;
 foreach v in array fields loop
  if jsonb_typeof(d->v) is distinct from 'array' or jsonb_array_length(d->v)>8 or not public.structured_ids_v1(p,s,d->v,array['MATERIAL']) then raise exception 'INVALID_KILL_CHAIN_REFERENCE' using errcode='22023';end if;
  allowed:=case v when 'supporting' then evidence when 'contradicting' then evidence when 'gaps' then array['INFORMATION_GAP'] when 'context' then array['TIMELINE_EVENT','INDICATOR','MALWARE','CVE','MITRE','BEHAVIOR_ASSESSMENT','INFRASTRUCTURE_CLUSTER','CAMPAIGN','ACTOR'] else telemetry end;
  if exists(select 1 from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.id::text in (select value from jsonb_array_elements_text(d->v)) and not coalesce(e.data->>'type'=any(allowed),false)) then raise exception 'KILL_CHAIN_REFERENCE_ROLE' using errcode='22023';end if;
  refs:=refs||(d->v);
 end loop;
 if jsonb_array_length(refs)>16 or (select count(distinct value) from jsonb_array_elements_text(refs))<>jsonb_array_length(refs) then raise exception 'KILL_CHAIN_REFERENCE_LIMIT_OR_DUPLICATE' using errcode='22023';end if;
 state:=d->>'status';conf:=d->>'confidence';cov:=d->>'coverage';
 if k='CKC_PHASE_ASSESSMENT' then
  if not coalesce(state in ('UNKNOWN','SUSPECTED','OBSERVED','NOT_OBSERVED','NOT_APPLICABLE'),false) or not (d->'confidence'='null'::jsonb or coalesce(conf in ('LOW','MODERATE','HIGH'),false))
   or not coalesce(cov in ('UNKNOWN','INSUFFICIENT','PARTIAL','ADEQUATE'),false) or not public.structured_text_v1(d,'telemetry',0,2000)
   then raise exception 'INVALID_KILL_CHAIN_PHASE' using errcode='22023';end if;
  if state in ('OBSERVED','SUSPECTED') and (conf is null or jsonb_array_length(d->'supporting')=0) then raise exception 'KILL_CHAIN_PHASE_REQUIRES_EVIDENCE' using errcode='22023';end if;
  if state in ('UNKNOWN','NOT_APPLICABLE') and conf is not null then raise exception 'KILL_CHAIN_UNASSESSED_CONFIDENCE' using errcode='22023';end if;
  if state='NOT_OBSERVED' and (conf is null or cov<>'ADEQUATE' or not public.structured_text_v1(d,'telemetry',10,2000) or jsonb_array_length(d->'telemetryEvidence')=0 or d->>'observedFrom' is null or d->>'observedThrough' is null) then raise exception 'KILL_CHAIN_NEGATIVE_REQUIRES_COVERAGE' using errcode='22023';end if;
  a:='observedFrom';b:='observedThrough';
 elsif k='CKC_ACTIVITY' then
  if not coalesce(state in ('OBSERVED','SUSPECTED'),false) or not coalesce(conf in ('LOW','MODERATE','HIGH'),false) or jsonb_array_length(d->'supporting')=0 then raise exception 'KILL_CHAIN_ACTIVITY_REQUIRES_EVIDENCE' using errcode='22023';end if;
  a:='from';b:='through';
 else
  life:=d->>'lifecycle';result:=d->>'testResult';
  if not coalesce(d->>'action' in ('DETECT','DENY','DISRUPT','DEGRADE','DECEIVE'),false) or not coalesce(life in ('PROPOSED','IMPLEMENTED','TEST_PENDING','TESTED'),false) or not coalesce(cov in ('UNKNOWN','GAP','PARTIAL','VERIFIED'),false)
   or not public.structured_text_v1(d,'scope',10,2000) or not public.structured_text_v1(d,'telemetry',0,2000) or not public.structured_text_v1(d,'testScope',0,2000)
   or (old_data is not null and old_data->>'action' is distinct from d->>'action') then raise exception 'INVALID_KILL_CHAIN_CONTROL' using errcode='22023';end if;
  if life<>'PROPOSED' and jsonb_array_length(d->'supporting')=0 then raise exception 'KILL_CHAIN_IMPLEMENTATION_REQUIRES_EVIDENCE' using errcode='22023';end if;
  if life='TESTED' then
   if not coalesce(result in ('PASS','PARTIAL','FAIL'),false) or not coalesce(d->>'testOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$',false) or not public.structured_diamond_time_v1(d->'testOn') or not public.structured_text_v1(d,'testScope',10,2000) or jsonb_array_length(d->'testEvidence')=0 then raise exception 'KILL_CHAIN_TEST_REQUIRES_PROOF' using errcode='22023';end if;
  elsif d->'testOn' is distinct from 'null'::jsonb or d->'testResult' is distinct from 'null'::jsonb or d->>'testScope'<>'' or jsonb_array_length(d->'testEvidence')<>0 then raise exception 'KILL_CHAIN_UNTESTED_CONTROL' using errcode='22023';end if;
  if (cov='VERIFIED' and (life<>'TESTED' or result is distinct from 'PASS' or not public.structured_text_v1(d,'telemetry',10,2000))) or (cov='PARTIAL' and (life='PROPOSED' or jsonb_array_length(d->'supporting')=0)) or (cov='GAP' and jsonb_array_length(d->'supporting')=0) then raise exception 'KILL_CHAIN_COVERAGE_REQUIRES_PROOF' using errcode='22023';end if;
 end if;
 if a is not null then
  if not public.structured_diamond_time_v1(d->a) or not public.structured_diamond_time_v1(d->b) or (d->>b is not null and d->>a is null) then raise exception 'KILL_CHAIN_INVALID_TIME' using errcode='22023';end if;
  if d->>a is not null and d->>b is not null then
   if (case when length(d->>a)=10 then (d->>a)::date::timestamp at time zone 'UTC' else (d->>a)::timestamptz end)>(case when length(d->>b)=10 then (d->>b)::date::timestamp at time zone 'UTC' else (d->>b)::timestamptz end)
    or (k='CKC_PHASE_ASSESSMENT' and state='NOT_OBSERVED' and (case when length(d->>a)=10 then (d->>a)::date::timestamp at time zone 'UTC' else (d->>a)::timestamptz end)=(case when length(d->>b)=10 then (d->>b)::date::timestamp at time zone 'UTC' else (d->>b)::timestamptz end)) then raise exception 'KILL_CHAIN_INVALID_INTERVAL' using errcode='22023';end if;
  end if;
 end if;
 pins:=public.structured_diamond_pins_v1(p,s,refs);
 -- The canonical timeline precision and actual saved dates are captured server-side.
 for pin in select value from jsonb_array_elements(pins) where value->>'type'='TIMELINE_EVENT' loop
  select * into tr from public.timeline_events where project_id=p and id=(pin->>'recordId')::uuid;
  if not found then raise exception 'KILL_CHAIN_TIMELINE_UNAVAILABLE' using errcode='42501';end if;
  times:=times||jsonb_build_array(jsonb_build_object('id',pin->>'id','recordId',tr.id,'from',to_char(tr.event_date at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'through',case when tr.occurred_end_at is not null then to_char(tr.occurred_end_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') else null end,'precision',tr.time_precision::text,'label',tr.time_label));
 end loop;
 return d||jsonb_build_object('pins',pins,'timelinePins',times);
end $$;
revoke all on function public.structured_kill_chain_entry_v1(uuid,uuid,text,text,jsonb,jsonb) from public,anon,authenticated;

create or replace function public.structured_method_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare handler text; result jsonb;
begin
  handler:=case m when 'SB' then 'structured_sb_kac_entry_v1' when 'KAC' then 'structured_sb_kac_entry_v1'
    when 'QIC' then 'structured_qic_entry_v1' when 'ACH' then 'structured_ach_entry_v1'
    when 'ISC' then 'structured_isc_entry_v1' when 'CKC' then 'structured_kill_chain_entry_v1' when 'DM' then case when k in ('DM_EVENT','DM_FEATURE') then 'structured_diamond_entry_v1' else 'structured_diamond_network_entry_v1' end end;
  if handler is null or to_regprocedure('public.'||handler||'(uuid,uuid,text,text,jsonb,jsonb)') is null then
    raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
  end if;
  execute format('select public.%I($1,$2,$3,$4,$5,$6)',handler) into result using p,s,m,k,d,old_data;
  return result;
end
$$;

-- One independently editable assessment per phase in each session; missing remains
-- an unsaved UNKNOWN in the projection. No automatic propagation between phases.
create unique index structured_kill_chain_phase_unique on public.structured_analysis_entries(session_id,(data->>'phase')) where kind='CKC_PHASE_ASSESSMENT' and not archived;
