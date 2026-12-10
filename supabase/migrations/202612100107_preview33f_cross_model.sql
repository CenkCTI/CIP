-- Explicit analyst-authored record links; matrix is a read projection.
create function public.structured_intrusion_link_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare src public.structured_analysis_entries%rowtype; dst public.structured_analysis_entries%rowtype; ts public.structured_analysis_sessions%rowtype; target_kind text; target_method text; target_session uuid; src_pin jsonb; dst_pin jsonb; refs jsonb; pinned jsonb; x jsonb; parent_s uuid;
begin
 if m is distinct from 'CKC' or k is distinct from 'INTRUSION_LINK'
 or not coalesce(public.structured_keys_v1(d,array['title','phaseId','targetSessionId','targetId','targetKind','expectedPhaseRevision','expectedTargetRevision','rationale','supporting']),false)
 or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'rationale',10,2000)
 or not coalesce(d->>'targetKind' in ('DM_EVENT','POP_DETECTION'),false)
 or not coalesce(jsonb_typeof(d->'expectedPhaseRevision')='number' and d->>'expectedPhaseRevision'~'^[1-9][0-9]{0,8}$',false)
 or not coalesce(jsonb_typeof(d->'expectedTargetRevision')='number' and d->>'expectedTargetRevision'~'^[1-9][0-9]{0,8}$',false)
 or not public.structured_ids_v1(p,s,d->'supporting',array['MATERIAL'])
 or jsonb_array_length(d->'supporting')>8
 or (select count(distinct value) from jsonb_array_elements_text(d->'supporting'))<>jsonb_array_length(d->'supporting')
 then raise exception 'INVALID_INTRUSION_LINK' using errcode='22023';end if;
 target_kind:=d->>'targetKind';target_method:=case target_kind when 'DM_EVENT' then 'DM' else 'POP' end;target_session:=(d->>'targetSessionId')::uuid;
 if target_session=s or (old_data is not null and (old_data->>'phaseId' is distinct from d->>'phaseId' or old_data->>'targetId' is distinct from d->>'targetId' or old_data->>'targetSessionId' is distinct from d->>'targetSessionId' or old_data->>'targetKind' is distinct from target_kind)) then raise exception 'INTRUSION_LINK_IDENTITY' using errcode='22023';end if;
 -- All mutations lock source session; target sessions are DM/POP only.
 select * into ts from public.structured_analysis_sessions where project_id=p and id=target_session and method=target_method and status<>'ARCHIVED' for share;
 if not found then raise exception 'INTRUSION_TARGET_SESSION_UNAVAILABLE' using errcode='42501';end if;
 select * into src from public.structured_analysis_entries where project_id=p and session_id=s and id::text=d->>'phaseId' and kind='CKC_PHASE_ASSESSMENT' and not archived;
 if not found then raise exception 'INTRUSION_PHASE_UNAVAILABLE' using errcode='42501';end if;
 select * into dst from public.structured_analysis_entries where project_id=p and session_id=target_session and id::text=d->>'targetId' and kind=target_kind and not archived;
 if not found then raise exception 'INTRUSION_TARGET_UNAVAILABLE' using errcode='42501';end if;
 if src.revision<>(d->>'expectedPhaseRevision')::int or dst.revision<>(d->>'expectedTargetRevision')::int then raise exception 'INTRUSION_ENDPOINT_CHANGED' using errcode='40001';end if;
 foreach parent_s in array array[s,target_session] loop
  x:=case when parent_s=s then src.data else dst.data end;
  refs:=coalesce(x->'supporting','[]'::jsonb)||coalesce(x->'contradicting','[]'::jsonb)||coalesce(x->'gaps','[]'::jsonb)||coalesce(x->'context','[]'::jsonb)||coalesce(x->'telemetryEvidence','[]'::jsonb)||case when x ? 'targetId' then jsonb_build_array(x->>'targetId') else '[]'::jsonb end;
  if public.structured_diamond_pins_v1(p,parent_s,refs) is distinct from x->'pins' then raise exception 'INTRUSION_REVIEW_ENDPOINT_FIRST' using errcode='40001';end if;
 end loop;
 pinned:=public.structured_diamond_pins_v1(p,s,d->'supporting');
 if exists(select 1 from jsonb_array_elements(pinned) q where q->>'type' in ('INFORMATION_GAP','COLLECTION_REQUIREMENT')) then raise exception 'INTRUSION_SUPPORT_ROLE' using errcode='22023';end if;
 src_pin:=public.structured_diamond_record_pin_v1(p,s,src.id::text,array['CKC_PHASE_ASSESSMENT'])||jsonb_build_object('sessionId',s);
 dst_pin:=public.structured_diamond_record_pin_v1(p,target_session,dst.id::text,array[target_kind])||jsonb_build_object('sessionId',target_session);
 return d||jsonb_build_object('phase',src.data->>'phase','tier',case when target_kind='POP_DETECTION' then dst.data->>'tier' else null end,'pins',pinned,'recordPins',jsonb_build_array(src_pin,dst_pin));
end $$;
revoke all on function public.structured_intrusion_link_v1(uuid,uuid,text,text,jsonb,jsonb) from public,anon,authenticated;

create or replace function public.structured_method_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare handler text; result jsonb;
begin
  handler:=case m when 'SB' then 'structured_sb_kac_entry_v1' when 'KAC' then 'structured_sb_kac_entry_v1'
    when 'QIC' then 'structured_qic_entry_v1' when 'ACH' then 'structured_ach_entry_v1'
    when 'ISC' then 'structured_isc_entry_v1' when 'CKC' then case when k='INTRUSION_LINK' then 'structured_intrusion_link_v1' else 'structured_kill_chain_entry_v1' end when 'POP' then 'structured_pyramid_entry_v1' when 'DM' then case when k in ('DM_EVENT','DM_FEATURE') then 'structured_diamond_entry_v1' else 'structured_diamond_network_entry_v1' end end;
  if handler is null or to_regprocedure('public.'||handler||'(uuid,uuid,text,text,jsonb,jsonb)') is null then
    raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
  end if;
  execute format('select public.%I($1,$2,$3,$4,$5,$6)',handler) into result using p,s,m,k,d,old_data;
  return result;
end
$$;

create unique index structured_intrusion_link_unique on public.structured_analysis_entries(session_id,(data->>'phaseId'),(data->>'targetId')) where kind='INTRUSION_LINK' and not archived;
