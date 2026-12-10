-- Keep legacy frozen packets and renderer 1 unchanged. Only the server-authorized writer can persist renderer 2.
alter table public.structured_frozen_outputs drop constraint structured_frozen_outputs_renderer_version_check;
alter table public.structured_frozen_outputs add constraint structured_frozen_outputs_renderer_version_check check(renderer_version in (1,2));
create or replace function public.structured_frozen_commit_v1(p uuid,a uuid,k text,s uuid,r integer,token text,packet jsonb,selection jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare b jsonb; oid uuid; stamp timestamptz; method text; fingerprint text; renderer smallint; existing public.structured_frozen_outputs%rowtype;
begin
 if a is null or not exists(select 1 from public.projects where id=p and owner_id=a) then raise exception 'NOT_FOUND' using errcode='42501';end if;
 b:=public.structured_history_bundle_internal_v1(p,k,s,r);
 if b->>'token' is distinct from token then raise exception 'SOURCE_CHANGED' using errcode='40001';end if;
 method:=case when k='SESSION' then b->'session'->>'method' else 'JUDGMENT' end;
 renderer:=case when not packet ? 'rendererVersion' then 1 when jsonb_typeof(packet->'rendererVersion')='number' and packet->>'rendererVersion'='2' then 2 else null end;
 if renderer is null or (renderer=2 and not coalesce((method='DM' and packet->>'layout'='DIAMOND') or (method='CKC' and packet->>'layout'='CHAIN') or (method='POP' and packet->>'layout'='PYRAMID'),false)) or (renderer=1 and coalesce(packet->>'layout' in ('DIAMOND','CHAIN','PYRAMID'),false)) then raise exception 'INVALID_RENDERER' using errcode='22023';end if;
 if jsonb_typeof(packet) is distinct from 'object' or octet_length(packet::text)>524288
  or not coalesce(packet->>'contract'='citem.analytical-output.v1' and packet->>'schemaVersion'='1' and packet->>'captureMode'='FROZEN'
  and packet->'source'->>'method'=method and packet->'source'->>'revision'=r::text
  and packet->>'type' is not null and char_length(packet->>'type') between 1 and 160
  and jsonb_typeof(packet->'rows')='array' and jsonb_array_length(packet->'rows') between 1 and 4,false)
 then raise exception 'INVALID_OUTPUT' using errcode='22023';end if;
 oid:=(packet->>'outputId')::uuid;stamp:=(packet->>'createdAt')::timestamptz;
 if oid is null or stamp is null or stamp>clock_timestamp()+interval '5 minutes' then raise exception 'INVALID_OUTPUT' using errcode='22023';end if;
 if jsonb_typeof(selection) is distinct from 'object' or octet_length(selection::text)>524288
  or not coalesce(jsonb_typeof(selection->'included')='array' and jsonb_typeof(selection->'excluded')='array'
   and jsonb_array_length(selection->'included')=jsonb_array_length(packet->'rows')
   and jsonb_array_length(selection->'included')+jsonb_array_length(selection->'excluded')=(packet->>'population')::integer,false)
  then raise exception 'INVALID_SELECTION' using errcode='22023';end if;
 fingerprint:=encode(sha256(convert_to(packet::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended(p::text||':frozen:'||oid::text,0));
 select * into existing from public.structured_frozen_outputs where id=oid;
 if found then
  if existing.project_id=p and existing.source_token=token and existing.content_fingerprint=fingerprint and existing.selection=selection and existing.created_by=a then return oid;end if;
  raise exception 'OUTPUT_ID_CONFLICT' using errcode='40001';
 end if;
 insert into public.structured_frozen_outputs(id,project_id,source_kind,session_id,judgment_id,source_revision,source_token,output_type,schema_version,renderer_version,selection,payload,content_fingerprint,created_at,created_by)
 values(oid,p,k,case when k='SESSION' then s end,case when k='JUDGMENT' then s end,r,token,packet->>'type',1,renderer,selection,packet,fingerprint,stamp,a);
 return oid;
end
$$;
revoke all on function public.structured_frozen_commit_v1(uuid,uuid,text,uuid,integer,text,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.structured_frozen_commit_v1(uuid,uuid,text,uuid,integer,text,jsonb,jsonb) to service_role;
