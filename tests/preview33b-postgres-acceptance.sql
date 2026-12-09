-- Disposable database; dedicated material fixtures, no dependence on mutable previous fixtures.
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('c3310000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Night Owl synthetic source','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3310000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','Night Owl other owner','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; p2 uuid:='b2000000-0000-4000-8000-000000000002'; s uuid; s2 uuid; e uuid; e2 uuid; m uuid; f uuid; r integer; b jsonb; meta jsonb; ev jsonb; ft jsonb; req uuid; replay boolean;
begin
 meta:='{"method":"DM","title":"PREVIEW33B Night Owl","question":"What does the source establish?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
 ev:='{"title":"Unknown attacker event","status":"DRAFT","confidence":null,"rationale":"","supporting":[],"contradicting":[],"gaps":[],"from":null,"through":null,"phase":"UNKNOWN","result":"UNKNOWN","direction":"","methodology":"","resources":"","technology":"","socioPolitical":"","limitations":""}';
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
 req:=gen_random_uuid();
 select entry_id into e from public.structured_save_v1(p,s,1,req,jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));
 select replayed into replay from public.structured_save_v1(p,s,1,req,jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));
 assert replay;
 select entry_id into m from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3310000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 ft:=jsonb_build_object('title','Reported victim organization','eventId',e,'corner','VICTIM','assessment','REPORTED','confidence','LOW','rationale','Source describes a possible target.','supporting',jsonb_build_array(m),'contradicting','[]'::jsonb,'gaps','[]'::jsonb,'canonicalId',null,'hypothesisId',null,'firstSeen',null,'lastSeen',null,'notes','No attribution.');
 select entry_id into f from public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft));
 b:=public.structured_history_read_v1(p,'SESSION',s,4);
 assert jsonb_array_length(b->'entries')=3;
 assert (select data->'pins'->0->>'revision' from public.structured_analysis_entries where id=f)='3';
 assert (select data->'pins'->0->>'recordId' from public.structured_analysis_entries where id=f)='c3310000-0000-4000-8000-000000000001';
 begin perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||'{"supporting":[]}'::jsonb));raise exception 'unsupported assessment accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('canonicalId',m)));raise exception 'invalid canonical role accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('contradicting',jsonb_build_array(m))));raise exception 'duplicate stance accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev||'{"from":"2026-12-10","through":"2026-12-09"}'::jsonb));raise exception 'invalid interval accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','DM_EVENT','entryId',e));raise exception 'orphan archive allowed';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 select session_id into s2 from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"title":"PREVIEW33B second session"}'::jsonb));
 select entry_id into e2 from public.structured_save_v1(p,s2,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));
 begin perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('eventId',e2)));raise exception 'foreign session parent accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_save_v1(p,s2,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('eventId',e2)));raise exception 'foreign session material accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p2,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));raise exception 'other owner accepted';exception when insufficient_privilege then null;end;
 -- Updating a material creates a new revision; existing feature pins never change.
 perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',m,'kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3310000-0000-4000-8000-000000000001','role','SUPPORTING','reason','Explicit review of source material.')));
 assert (select data->'pins'->0->>'revision' from public.structured_analysis_entries where id=f)='3';
 perform public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',f,'kind','DM_FEATURE','data',ft));
 assert (select data->'pins'->0->>'revision' from public.structured_analysis_entries where id=f)='5';
 assert b=public.structured_history_read_v1(p,'SESSION',s,4);
 perform public.structured_save_v1(p,s,6,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','DM_FEATURE','entryId',f));
 perform public.structured_save_v1(p,s,7,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','DM_EVENT','entryId',e));
 assert (select count(*) from public.structured_analysis_entries where session_id=s and archived)=2;
 assert b=public.structured_history_read_v1(p,'SESSION',s,4);
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33B%');
 assert not exists(select 1 from public.structured_analysis_entries where kind in ('DM_EVENT','DM_FEATURE'));
end $$;
reset role;
