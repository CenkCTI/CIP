-- Real RPC and owner isolation; fixture is installed in disposable PostgreSQL.
-- Own sources avoid coupling to prior tests that archive or modify shared fixtures.
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('c3300000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','PREVIEW33A independent report','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3300000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','PREVIEW33A foreign report','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001';
 foreign_p uuid:='b2000000-0000-4000-8000-000000000002';
 src uuid:='c3300000-0000-4000-8000-000000000001';
 other_src uuid:='c3300000-0000-4000-8000-000000000002';
 m text; s uuid; e uuid; req uuid; meta jsonb; change jsonb; b jsonb; replay boolean; target uuid; finding uuid; feedback uuid;
begin
 foreach m in array array['SB','KAC','QIC','ACH','ISC','DM','CKC','POP'] loop
  meta:=jsonb_build_object('method',m,'title','PREVIEW33A '||m,'question','What does the evidence establish?','questionId',null,'objective','','scope','','limitations','','status','DRAFT','reviewOn',null);
  req:=gen_random_uuid(); change:=jsonb_build_object('op','CREATE','data',meta);
  select session_id into s from public.structured_save_v1(p,null,null,req,change);
  select replayed into replay from public.structured_save_v1(p,null,null,req,change);
  assert replay;
  assert exists(select 1 from public.structured_analysis_directory_v1 where id=s and method=m and revision=1);
  change:=jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',src,'role','SUPPORTING','reason',''));
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),change);
  b:=public.structured_history_read_v1(p,'SESSION',s,2);
  assert b->'session'->>'method'=m and b->'entries'->0->'data'->'basis'->>'id'=src::text;
  begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_set(change,'{data,recordId}',to_jsonb(other_src)));
   raise exception 'foreign material accepted'; exception when insufficient_privilege then null; end;
  begin perform public.structured_save_v1(p,s,1,gen_random_uuid(),change);
   raise exception 'stale revision accepted'; exception when serialization_failure then null; end;
  begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','METADATA','data',meta||'{"method":"UNKNOWN"}'::jsonb));
   raise exception 'method mutation accepted'; exception when invalid_parameter_value then null; end;
  if m in ('DM','CKC','POP') then
   begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data','{}'::jsonb));
    raise exception 'unimplemented kind accepted'; exception when invalid_parameter_value then null; end;
   begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','IDEA','data','{}'::jsonb));
    raise exception 'foreign method kind accepted'; exception when invalid_parameter_value then null; end;
  end if;
  assert (select revision from public.structured_analysis_sessions where id=s)=2;
  if m in ('DM','CKC','POP') then
   select entry_id into finding from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FINDING','data',jsonb_build_object('type','OBSERVATION','title','Shared observation','statement','The report records a relevant observation.','rationale','The source provides the basis for this observation.','limitations','','supporting',jsonb_build_array(e),'contradicting','[]'::jsonb,'objects','[]'::jsonb)));
   select entry_id into feedback from public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','INFORMATION_GAP','recordId',null,'description','Missing corroborating telemetry','reason','Additional observation is necessary.','originId',finding,'gapId',null)));
   select id into target from public.structured_analysis_sessions where project_id=p and title='PREVIEW33A SB';
   perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','RELATION','data',jsonb_build_object('sessionId',target,'type','RELATED','reason','Review the shared source context.')));
   perform public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','METADATA','data',meta||'{"status":"IN_PROGRESS","scope":"Updated shared scope"}'::jsonb));
   assert (select revision from public.structured_analysis_sessions where id=s)=6;
   assert (select count(*) from public.structured_analysis_entries where session_id=s)=4;
   assert (select data->>'targetRevision' from public.structured_analysis_entries where session_id=s and kind='RELATION')='2';
   b:=public.structured_history_read_v1(p,'SESSION',s,2);
   assert b->'session'->>'method'=m and b->'session'->>'scope'='' and jsonb_array_length(b->'entries')=1;
   b:=public.structured_history_read_v1(p,'SESSION',s,6);
   assert b->'session'->>'scope'='Updated shared scope' and jsonb_array_length(b->'entries')=4;
  end if;
  begin perform public.structured_save_v1(foreign_p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
   raise exception 'foreign project accepted'; exception when insufficient_privilege then null; end;
 end loop;
 begin perform public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"UNKNOWN"}'::jsonb));
  raise exception 'unknown method accepted'; exception when check_violation then null; end;
 assert (select count(*) from public.structured_analysis_sessions where project_id=p and title like 'PREVIEW33A %')=8;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33A %');
 assert not exists(select 1 from public.structured_analysis_entries e join public.structured_analysis_sessions s on s.id=e.session_id where s.title like 'PREVIEW33A %');
end $$;
reset role;
