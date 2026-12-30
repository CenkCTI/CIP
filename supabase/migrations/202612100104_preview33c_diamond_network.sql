-- Canonical relation/threads/groups; all writes remain in structured_save_v1.
-- Existing 103 events/features and their historical snapshots are unchanged.
create function public.structured_diamond_record_pin_v1(p uuid,s uuid,r text,kinds text[]) returns jsonb
language plpgsql stable set search_path='' as $$
declare e public.structured_analysis_entries%rowtype;
begin
 select * into e from public.structured_analysis_entries where project_id=p and session_id=s and id::text=r and kind=any(kinds) and not archived;
 if not found then raise exception 'DIAMOND_REFERENCE_UNAVAILABLE' using errcode='42501';end if;
 return jsonb_build_object('id',e.id,'kind',e.kind,'revision',e.revision,'title',e.data->>'title');
end $$;

create function public.structured_diamond_network_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare refs jsonb; pins jsonb; rp jsonb:='[]'; v text; a text; b text; t text; source text; anchor text; container text; ep jsonb; cp jsonb; corner text; anchor_data jsonb; w1 text; w2 text; witness jsonb:='[]';
 common text[]:=array['title','confidence','rationale','supporting','contradicting','gaps'];
begin
 if m is distinct from 'DM' or k not in ('DM_RELATION','DM_THREAD','DM_GROUP','DM_MEMBERSHIP') then raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';end if;
 if not coalesce(public.structured_keys_v1(d,common||case k when 'DM_RELATION' then array['fromEventId','toEventId','type','source','anchorId','decision','threadId'] when 'DM_MEMBERSHIP' then array['containerId','eventId','state','order'] else array['question','criteria'] end),false)
  or not public.structured_text_v1(d,'title',3,160) or not public.structured_text_v1(d,'rationale',10,2000)
  or not (d->'confidence'='null'::jsonb or coalesce(d->>'confidence' in ('LOW','MODERATE','HIGH'),false))
  then raise exception 'INVALID_DIAMOND_NETWORK_RECORD' using errcode='22023';end if;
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
 if d->>'confidence' is not null and jsonb_array_length(d->'supporting')=0 then raise exception 'DIAMOND_CONFIDENCE_REQUIRES_BASIS' using errcode='22023';end if;
 if k in ('DM_THREAD','DM_GROUP') then
  if not public.structured_text_v1(d,'question',5,2000) or not public.structured_text_v1(d,'criteria',10,2000) then raise exception 'INVALID_DIAMOND_CONTAINER' using errcode='22023';end if;
  if old_data is null and (select count(*) from public.structured_analysis_entries where project_id=p and session_id=s and kind=k and not archived)>=20 then raise exception 'DIAMOND_CONTAINER_LIMIT' using errcode='22023';end if;
 elsif k='DM_MEMBERSHIP' then
  if not coalesce(d->>'state' in ('INCLUDED','EXCLUDED'),false) or jsonb_typeof(d->'order') is distinct from 'number' or not coalesce(d->>'order'~'^[0-9]{1,5}$' and (d->>'order')::integer<=10000,false)
   then raise exception 'INVALID_DIAMOND_MEMBERSHIP' using errcode='22023';end if;
  container:=d->>'containerId'; a:=d->>'eventId';
  cp:=public.structured_diamond_record_pin_v1(p,s,container,array['DM_THREAD','DM_GROUP']);
  ep:=public.structured_diamond_record_pin_v1(p,s,a,array['DM_EVENT']);
  rp:=jsonb_build_array(cp,ep);
  if cp->>'kind'='DM_THREAD' and d->>'state'<>'INCLUDED' then raise exception 'DIAMOND_THREAD_MEMBERSHIP_INCLUDED' using errcode='22023';end if;
  if old_data is not null and (old_data->>'containerId' is distinct from container or old_data->>'eventId' is distinct from a) then raise exception 'DIAMOND_MEMBERSHIP_IDENTITY' using errcode='22023';end if;
  if old_data is null and (select count(*) from public.structured_analysis_entries where project_id=p and session_id=s and kind=k and not archived and data->>'containerId'=container)>=100 then raise exception 'DIAMOND_MEMBERSHIP_LIMIT' using errcode='22023';end if;
 else
  a:=d->>'fromEventId';b:=d->>'toEventId';t:=d->>'type';source:=d->>'source';anchor:=d->>'anchorId';container:=d->>'threadId';
  if a is null or b is null or a=b or not coalesce(t in ('PRECEDES','ENABLES','SHARES_INFRASTRUCTURE','SHARES_CAPABILITY','POSSIBLY_RELATED'),false)
   or not coalesce(source in ('MANUAL','EXACT_MATCH','SHARED_MATERIAL'),false) or not coalesce(d->>'decision' in ('PENDING','ACCEPTED','REJECTED'),false)
   or not (jsonb_typeof(d->'anchorId') in ('null','string') and jsonb_typeof(d->'threadId') in ('null','string'))
   or (source='MANUAL')<>(anchor is null)
   or (d->>'decision'='ACCEPTED')<>(d->>'confidence' is not null)
   or (container is not null and (d->>'decision'<>'ACCEPTED' or t not in ('PRECEDES','ENABLES')))
   or (source='SHARED_MATERIAL' and t<>'POSSIBLY_RELATED')
   then raise exception 'INVALID_DIAMOND_RELATION' using errcode='22023';end if;
  if old_data is not null and (old_data->>'fromEventId' is distinct from a or old_data->>'toEventId' is distinct from b or old_data->>'type' is distinct from t or old_data->>'source' is distinct from source or old_data->>'anchorId' is distinct from anchor)
   then raise exception 'DIAMOND_RELATION_IDENTITY' using errcode='22023';end if;
  rp:=jsonb_build_array(public.structured_diamond_record_pin_v1(p,s,a,array['DM_EVENT']),public.structured_diamond_record_pin_v1(p,s,b,array['DM_EVENT']));
  if anchor is not null then
   select e.data into anchor_data from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and e.kind='MATERIAL' and not e.archived and e.id::text=anchor;
   if not found then raise exception 'DIAMOND_ANCHOR_UNAVAILABLE' using errcode='42501';end if;
   if source='EXACT_MATCH' then
    -- Exact identity must be recorded on both events, same corner and same saved canonical material.
    select x.data->>'corner',x.id::text,y.id::text into corner,w1,w2 from public.structured_analysis_entries x
     join public.structured_analysis_entries y on y.project_id=x.project_id and y.session_id=x.session_id and y.kind='DM_FEATURE' and not y.archived and y.data->>'eventId'=b and y.data->>'canonicalId'=anchor and y.data->>'corner'=x.data->>'corner' and y.data->>'assessment'<>'UNKNOWN'
     where x.project_id=p and x.session_id=s and x.kind='DM_FEATURE' and not x.archived and x.data->>'eventId'=a and x.data->>'canonicalId'=anchor and x.data->>'assessment'<>'UNKNOWN' order by x.id,y.id limit 1;
    if not found or (t='SHARES_INFRASTRUCTURE' and corner<>'INFRASTRUCTURE') or (t='SHARES_CAPABILITY' and corner<>'CAPABILITY') or t in ('PRECEDES','ENABLES') then raise exception 'DIAMOND_EXACT_MATCH_UNSUPPORTED' using errcode='22023';end if;
   elsif source='SHARED_MATERIAL' then
    select e.id::text into w1 from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and not e.archived and ((e.kind='DM_EVENT' and e.id::text=a) or (e.kind='DM_FEATURE' and e.data->>'eventId'=a)) and e.data->'supporting' ? anchor order by e.kind,e.id limit 1;
    select e.id::text into w2 from public.structured_analysis_entries e where e.project_id=p and e.session_id=s and not e.archived and ((e.kind='DM_EVENT' and e.id::text=b) or (e.kind='DM_FEATURE' and e.data->>'eventId'=b)) and e.data->'supporting' ? anchor order by e.kind,e.id limit 1;
    if w1 is null or w2 is null then raise exception 'DIAMOND_SHARED_MATERIAL_UNSUPPORTED' using errcode='22023';end if;
   end if;
   witness:=jsonb_build_array(public.structured_diamond_record_pin_v1(p,s,w1,array['DM_EVENT','DM_FEATURE'])||jsonb_build_object('eventId',a),public.structured_diamond_record_pin_v1(p,s,w2,array['DM_EVENT','DM_FEATURE'])||jsonb_build_object('eventId',b));
   refs:=refs||jsonb_build_array(anchor);
  end if;
  if container is not null then
   cp:=public.structured_diamond_record_pin_v1(p,s,container,array['DM_THREAD']);
   rp:=rp||jsonb_build_array(cp);
   if (select count(distinct data->>'eventId') from public.structured_analysis_entries where project_id=p and session_id=s and kind='DM_MEMBERSHIP' and not archived and data->>'containerId'=container and data->>'state'='INCLUDED' and data->>'eventId' in (a,b))<>2 then raise exception 'DIAMOND_THREAD_ENDPOINTS_NOT_MEMBERS' using errcode='22023';end if;
   -- No cycles in accepted chronological/causal branches. UNION deduplicates traversed vertices.
   if exists(with recursive reachable(id) as (
     select b
     union
     select r.data->>'toEventId' from public.structured_analysis_entries r join reachable w on r.data->>'fromEventId'=w.id
      where r.project_id=p and r.session_id=s and r.kind='DM_RELATION' and not r.archived and r.data->>'threadId'=container and r.data->>'decision'='ACCEPTED' and r.data->>'type' in ('PRECEDES','ENABLES')
       and not (r.data->>'fromEventId'=a and r.data->>'toEventId'=b and r.data->>'type'=t and r.data->>'source'=source and coalesce(r.data->>'anchorId','')=coalesce(anchor,''))
    ) select 1 from reachable where id=a) then raise exception 'DIAMOND_THREAD_CYCLE' using errcode='22023';end if;
  end if;
 end if;
 pins:=public.structured_diamond_pins_v1(p,s,refs);
 return d||jsonb_build_object('pins',pins,'recordPins',rp)||case when k='DM_RELATION' then jsonb_build_object('witnessPins',witness) else '{}'::jsonb end;
end $$;
revoke all on function public.structured_diamond_record_pin_v1(uuid,uuid,text,text[]),public.structured_diamond_network_entry_v1(uuid,uuid,text,text,jsonb,jsonb) from public,anon,authenticated;

create or replace function public.structured_method_entry_v1(p uuid,s uuid,m text,k text,d jsonb,old_data jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare handler text; result jsonb;
begin
  handler:=case m when 'SB' then 'structured_sb_kac_entry_v1' when 'KAC' then 'structured_sb_kac_entry_v1'
    when 'QIC' then 'structured_qic_entry_v1' when 'ACH' then 'structured_ach_entry_v1'
    when 'ISC' then 'structured_isc_entry_v1' when 'DM' then case when k in ('DM_EVENT','DM_FEATURE') then 'structured_diamond_entry_v1' else 'structured_diamond_network_entry_v1' end end;
  if handler is null or to_regprocedure('public.'||handler||'(uuid,uuid,text,text,jsonb,jsonb)') is null then
    raise exception 'INVALID_METHOD_ENTRY' using errcode='22023';
  end if;
  execute format('select public.%I($1,$2,$3,$4,$5,$6)',handler) into result using p,s,m,k,d,old_data;
  return result;
end
$$;

-- Symmetric candidate identity is canonical regardless of the starting event.
create unique index structured_diamond_relation_unique on public.structured_analysis_entries(
 session_id,(case when data->>'type' in ('PRECEDES','ENABLES') then data->>'fromEventId' else least(data->>'fromEventId',data->>'toEventId') end),
 (case when data->>'type' in ('PRECEDES','ENABLES') then data->>'toEventId' else greatest(data->>'fromEventId',data->>'toEventId') end),
 (data->>'type'),(data->>'source'),(coalesce(data->>'anchorId',''))) where kind='DM_RELATION' and not archived;
create unique index structured_diamond_membership_unique on public.structured_analysis_entries(session_id,(data->>'containerId'),(data->>'eventId')) where kind='DM_MEMBERSHIP' and not archived;
create index structured_diamond_network_container on public.structured_analysis_entries(project_id,session_id,(data->>'containerId')) where kind='DM_MEMBERSHIP' and not archived;

create function public.structured_diamond_network_archive_guard_v1() returns trigger
language plpgsql set search_path='' as $$
begin
 if old.archived or not new.archived then return new;end if;
 if old.kind='DM_EVENT' and exists(select 1 from public.structured_analysis_entries e where e.project_id=old.project_id and e.session_id=old.session_id and not e.archived and ((e.kind='DM_RELATION' and old.id::text in (e.data->>'fromEventId',e.data->>'toEventId')) or (e.kind='DM_MEMBERSHIP' and e.data->>'eventId'=old.id::text))) then raise exception 'DIAMOND_ARCHIVE_RELATIONS_AND_MEMBERSHIPS_FIRST' using errcode='22023';end if;
 if old.kind in ('DM_THREAD','DM_GROUP') and exists(select 1 from public.structured_analysis_entries e where e.project_id=old.project_id and e.session_id=old.session_id and not e.archived and ((e.kind='DM_MEMBERSHIP' and e.data->>'containerId'=old.id::text) or (e.kind='DM_RELATION' and e.data->>'threadId'=old.id::text))) then raise exception 'DIAMOND_ARCHIVE_CONTAINER_CHILDREN_FIRST' using errcode='22023';end if;
 if old.kind='DM_MEMBERSHIP' and exists(select 1 from public.structured_analysis_entries e where e.project_id=old.project_id and e.session_id=old.session_id and not e.archived and e.kind='DM_RELATION' and e.data->>'threadId'=old.data->>'containerId' and old.data->>'eventId' in (e.data->>'fromEventId',e.data->>'toEventId')) then raise exception 'DIAMOND_ARCHIVE_THREAD_EDGES_FIRST' using errcode='22023';end if;
 return new;
end $$;
revoke all on function public.structured_diamond_network_archive_guard_v1() from public,anon,authenticated;
create trigger structured_diamond_network_archive_guard before update on public.structured_analysis_entries for each row execute function public.structured_diamond_network_archive_guard_v1();

-- Investigation-level saved-reference inventory. It inherits the RLS of every base
-- table. It exposes no new raw source content and never mutates or attributes.
create view public.structured_diamond_pivot_inventory_v1 with (security_invoker=true) as
 select f.project_id,f.session_id,e.id as event_id,e.data->>'title' as event_title,e.revision as event_revision,
 f.id as feature_id,f.data->>'title' as feature_title,f.revision as feature_revision,f.data->>'corner' as corner,
 pin.value->>'type' as canonical_type,(pin.value->>'recordId')::uuid as canonical_record_id,pin.value->>'label' as canonical_label,f.data->>'assessment' as assessment
 from public.structured_analysis_entries f
 join public.structured_analysis_entries e on e.project_id=f.project_id and e.session_id=f.session_id and e.id::text=f.data->>'eventId' and e.kind='DM_EVENT' and not e.archived
 join public.structured_analysis_sessions s on s.project_id=f.project_id and s.id=f.session_id and s.method='DM' and s.status<>'ARCHIVED'
 cross join lateral jsonb_array_elements(case when f.kind='DM_FEATURE' then coalesce(f.data->'pins','[]'::jsonb) else '[]'::jsonb end) pin(value)
 where f.kind='DM_FEATURE' and not f.archived and f.data->>'assessment'<>'UNKNOWN' and pin.value->>'id'=f.data->>'canonicalId';
revoke all on public.structured_diamond_pivot_inventory_v1 from public,anon,authenticated;
grant select on public.structured_diamond_pivot_inventory_v1 to authenticated;
