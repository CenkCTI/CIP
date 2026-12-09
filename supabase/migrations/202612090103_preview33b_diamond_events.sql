-- Diamond event/feature additions to the canonical revisioned session engine.
-- No new tables, grants, direct client writes or weakening of existing RLS.
create function public.structured_diamond_time_v1(v jsonb) returns boolean
language plpgsql stable set search_path='' as $$
declare t text;
begin
 if v='null'::jsonb then return true;end if;
 if jsonb_typeof(v) is distinct from 'string' then return false;end if;
 t:=v#>>'{}';
 if t~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then perform t::date;return true;end if;
 if t~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]Z$' then perform t::timestamptz;return true;end if;
 return false;
exception when datetime_field_overflow or invalid_datetime_format then return false;
end $$;

create function public.structured_diamond_pins_v1(p uuid,s uuid,refs jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare e public.structured_analysis_entries%rowtype; b jsonb; live jsonb; pins jsonb:='[]'; rid text;
begin
 for rid in select distinct value from jsonb_array_elements_text(refs) order by value loop
  select * into e from public.structured_analysis_entries where project_id=p and session_id=s and id::text=rid and kind='MATERIAL' and not archived;
  if not found then raise exception 'DIAMOND_MATERIAL_UNAVAILABLE' using errcode='42501';end if;
  b:=e.data->'basis';live:=public.structured_material_v1(p,e.data->>'type',(e.data->>'recordId')::uuid);
  if live is null or live->>'availability'<>'AVAILABLE' then raise exception 'DIAMOND_MATERIAL_UNAVAILABLE' using errcode='42501';end if;
  if b is distinct from live then raise exception 'DIAMOND_REVIEW_MATERIAL_FIRST' using errcode='40001';end if;
  pins:=pins||jsonb_build_array(jsonb_build_object('id',e.id,'revision',e.revision,'type',b->>'type','recordId',b->>'id','label',b->>'label','version',b->>'version','availability',b->>'availability','fingerprint',encode(sha256(convert_to(b::text,'UTF8')),'hex'),
   'sourceGrade',b->'source'->>'grade','sourceReview',b->'source'->>'reviewId','annotationGrade',b->'annotation'->>'grade','annotationReview',b->'annotation'->>'reviewId','assertionGrade',b->'assertion'->>'grade','assertionReview',b->'assertion'->>'reviewId','behaviorReview',b->'attack'->>'assessmentReviewId'));
 end loop;
 return pins;
end $$;

create function public.structured_diamond_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare refs jsonb; pins jsonb; c jsonb; h public.analytic_hypothesis_current_v1%rowtype; hp jsonb:='null'; v text; a text; b text; parent uuid;
 common text[]:=array['title','confidence','rationale','supporting','contradicting','gaps'];
begin
 if m is distinct from 'DM' or k not in ('DM_EVENT','DM_FEATURE') then raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';end if;
 if not coalesce(public.structured_keys_v1(d,common||case when k='DM_EVENT' then array['status','from','through','phase','result','direction','methodology','resources','technology','socioPolitical','limitations'] else array['eventId','corner','assessment','canonicalId','hypothesisId','firstSeen','lastSeen','notes'] end),false)
  or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'rationale',0,2000)
  or not (d->'confidence'='null'::jsonb or coalesce(d->>'confidence' in ('LOW','MODERATE','HIGH'),false))
  then raise exception 'INVALID_DIAMOND_RECORD' using errcode='22023';end if;
 foreach v in array array['supporting','contradicting','gaps'] loop
  if jsonb_typeof(d->v) is distinct from 'array' or jsonb_array_length(d->v)>8 or not public.structured_ids_v1(p,s,d->v,array['MATERIAL'])
   then raise exception 'INVALID_DIAMOND_REFERENCES' using errcode='22023';end if;
 end loop;
 refs:=(d->'supporting')||(d->'contradicting')||(d->'gaps');
 if jsonb_array_length(refs)>16 or (select count(distinct value) from jsonb_array_elements_text(refs))<>jsonb_array_length(refs)
  then raise exception 'DUPLICATE_DIAMOND_REFERENCE' using errcode='22023';end if;
 if exists(select 1 from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.id::text in(select value from jsonb_array_elements_text(d->'gaps')) and e.data->>'type'<>'INFORMATION_GAP')
  or exists(select 1 from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.id::text in(select value from jsonb_array_elements_text((d->'supporting')||(d->'contradicting'))) and e.data->>'type' in ('INFORMATION_GAP','COLLECTION_REQUIREMENT'))
  then raise exception 'DIAMOND_REFERENCE_ROLE' using errcode='22023';end if;
 if d->>'confidence' is not null and (not public.structured_text_v1(d,'rationale',10,2000) or jsonb_array_length(d->'supporting')=0)
  then raise exception 'DIAMOND_CONFIDENCE_REQUIRES_BASIS' using errcode='22023';end if;
 if k='DM_EVENT' then
  if not coalesce(d->>'status' in ('DRAFT','IN_PROGRESS','COMPLETED'),false)
   or not coalesce(d->>'phase' in ('UNKNOWN','RECONNAISSANCE','WEAPONIZATION','DELIVERY','EXPLOITATION','INSTALLATION','COMMAND_AND_CONTROL','ACTIONS_ON_OBJECTIVES'),false)
   or not coalesce(d->>'result' in ('UNKNOWN','SUCCESS','FAILURE'),false)
   or not public.structured_text_v1(d,'direction',0,300)
   then raise exception 'INVALID_DIAMOND_EVENT' using errcode='22023';end if;
  foreach v in array array['methodology','resources','technology','socioPolitical','limitations'] loop
   if not public.structured_text_v1(d,v,0,1000) then raise exception 'INVALID_DIAMOND_META' using errcode='22023';end if;
  end loop;
  a:='from';b:='through';
  if old_data is null and (select count(*) from public.structured_analysis_entries where project_id=p and session_id=s and kind=k and not archived)>=100 then raise exception 'DIAMOND_EVENT_LIMIT' using errcode='22023';end if;
 else
  if not coalesce(d->>'corner' in ('ADVERSARY','INFRASTRUCTURE','CAPABILITY','VICTIM'),false)
   or not coalesce(d->>'assessment' in ('UNKNOWN','OBSERVED','REPORTED','INFERRED'),false)
   or not public.structured_text_v1(d,'notes',0,1000)
   or (d->>'assessment'='UNKNOWN')<>(d->>'confidence' is null)
   or not (jsonb_typeof(d->'canonicalId') in ('null','string') and jsonb_typeof(d->'hypothesisId') in ('null','string'))
   or (d->>'hypothesisId' is not null and (d->>'corner'<>'ADVERSARY' or d->>'canonicalId' is not null))
   or (old_data is not null and (old_data->>'eventId' is distinct from d->>'eventId' or old_data->>'corner' is distinct from d->>'corner'))
   then raise exception 'INVALID_DIAMOND_FEATURE' using errcode='22023';end if;
  select id into parent from public.structured_analysis_entries where project_id=p and session_id=s and id::text=d->>'eventId' and kind='DM_EVENT' and not archived;
  if not found then raise exception 'DIAMOND_EVENT_UNAVAILABLE' using errcode='42501';end if;
  if old_data is null and (select count(*) from public.structured_analysis_entries where project_id=p and session_id=s and kind=k and not archived and data->>'eventId'=parent::text)>=24 then raise exception 'DIAMOND_FEATURE_LIMIT' using errcode='22023';end if;
  if d->>'canonicalId' is not null then
   select e.data into c from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.id::text=d->>'canonicalId' and e.kind='MATERIAL' and not e.archived;
   if not found then raise exception 'DIAMOND_CANONICAL_UNAVAILABLE' using errcode='42501';end if;
   if not coalesce(case d->>'corner' when 'ADVERSARY' then c->>'type'='ACTOR' when 'INFRASTRUCTURE' then c->>'type' in ('INDICATOR','INFRASTRUCTURE_CLUSTER') when 'CAPABILITY' then c->>'type' in ('MALWARE','MITRE','CVE','BEHAVIOR_ASSESSMENT') else false end,false)
    then raise exception 'DIAMOND_CANONICAL_ROLE' using errcode='22023';end if;
   refs:=refs||jsonb_build_array(d->>'canonicalId');
  end if;
  if d->>'hypothesisId' is not null then
   select * into h from public.analytic_hypothesis_current_v1 where project_id=p and hypothesis_id::text=d->>'hypothesisId' and status<>'RETIRED';
   if not found then raise exception 'DIAMOND_HYPOTHESIS_UNAVAILABLE' using errcode='42501';end if;
   hp:=jsonb_build_object('id',h.hypothesis_id,'version',h.id,'revision',h.revision,'title',left(h.title,160));
  end if;
  a:='firstSeen';b:='lastSeen';
 end if;
 if not public.structured_diamond_time_v1(d->a) or not public.structured_diamond_time_v1(d->b)
  then raise exception 'DIAMOND_INVALID_TIME' using errcode='22023';end if;
 if d->>a is not null and d->>b is not null and (case when length(d->>a)=10 then (d->>a)::date::timestamp at time zone 'UTC' else (d->>a)::timestamptz end)>(case when length(d->>b)=10 then (d->>b)::date::timestamp at time zone 'UTC' else (d->>b)::timestamptz end)
  then raise exception 'DIAMOND_INVALID_INTERVAL' using errcode='22023';end if;
 pins:=public.structured_diamond_pins_v1(p,s,refs);
 return d||jsonb_build_object('pins',pins)||case when k='DM_FEATURE' then jsonb_build_object('hypothesis',hp) else '{}'::jsonb end;
end $$;
revoke all on function public.structured_diamond_time_v1(jsonb),public.structured_diamond_pins_v1(uuid,uuid,jsonb),public.structured_diamond_entry_v1(uuid,uuid,text,text,jsonb,jsonb) from public,anon,authenticated;

create or replace function public.structured_method_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare handler text; result jsonb;
begin
  handler:=case m when 'SB' then 'structured_sb_kac_entry_v1' when 'KAC' then 'structured_sb_kac_entry_v1'
    when 'QIC' then 'structured_qic_entry_v1' when 'ACH' then 'structured_ach_entry_v1'
    when 'ISC' then 'structured_isc_entry_v1' when 'DM' then 'structured_diamond_entry_v1' end;
  if handler is null or to_regprocedure('public.'||handler||'(uuid,uuid,text,text,jsonb,jsonb)') is null then
    raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
  end if;
  execute format('select public.%I($1,$2,$3,$4,$5,$6)',handler) into result using p,s,m,k,d,old_data;
  return result;
end
$$;


-- The canonical archive operation bypasses method entry handlers. Reject archiving
-- a parent until its active features are archived; keep every journal revision.
create function public.structured_diamond_archive_guard_v1() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.kind='DM_EVENT' and not old.archived and new.archived and exists(select 1 from public.structured_analysis_entries e where e.project_id=old.project_id and e.session_id=old.session_id and e.kind='DM_FEATURE' and not e.archived and e.data->>'eventId'=old.id::text)
  then raise exception 'DIAMOND_ARCHIVE_FEATURES_FIRST' using errcode='22023';end if;
 return new;
end $$;
revoke all on function public.structured_diamond_archive_guard_v1() from public,anon,authenticated;
create trigger structured_diamond_archive_guard before update on public.structured_analysis_entries for each row execute function public.structured_diamond_archive_guard_v1();
create index structured_diamond_event_features on public.structured_analysis_entries(project_id,session_id,(data->>'eventId')) where kind='DM_FEATURE' and not archived;
