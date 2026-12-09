-- Disposable database; dedicated material fixtures, no dependence on mutable previous fixtures.
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('c3310000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Night Owl synthetic source','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3310000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','Night Owl other owner','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000002');
insert into public.indicators(id,project_id,value,type) values
 ('c3311000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','relay-night-owl.example.invalid','DOMAIN'),
 ('c3311000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','foreign-night-owl.example.invalid','DOMAIN');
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
-- Two independently saved events share one canonical domain; no automatic attribution.
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; s uuid; e1 uuid; e2 uuid; mi uuid; ms uuid; f1 uuid; f2 uuid; rev integer; meta jsonb; ev jsonb; ft jsonb;
begin
 meta:='{"method":"DM","title":"PREVIEW33B exact domain","question":"Which exact entity is shared?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
 ev:='{"title":"Domain seen in first event","status":"DRAFT","confidence":null,"rationale":"","supporting":[],"contradicting":[],"gaps":[],"from":"2026-12-01T10:00:00Z","through":"2026-12-01T10:01:00Z","phase":"UNKNOWN","result":"UNKNOWN","direction":"","methodology":"","resources":"","technology":"","socioPolitical":"","limitations":""}';
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
 select entry_id into e1 from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));
 select entry_id into e2 from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev||'{"title":"Domain seen in second event"}'::jsonb));
 select entry_id into mi from public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3311000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
 select entry_id into ms from public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3310000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 ft:=jsonb_build_object('title','Observed shared domain','eventId',e1,'corner','INFRASTRUCTURE','assessment','OBSERVED','confidence','LOW','rationale','Report associates domain with this event.','supporting',jsonb_build_array(ms),'contradicting','[]'::jsonb,'gaps','[]'::jsonb,'canonicalId',mi,'hypothesisId',null,'firstSeen',null,'lastSeen',null,'notes','Shared domain is not actor attribution.');
 select entry_id into f1 from public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft));
 select entry_id into f2 from public.structured_save_v1(p,s,6,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('eventId',e2)));
 assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='DM_FEATURE' and data->>'canonicalId'=mi::text)=2;
 assert not exists(select 1 from public.structured_analysis_entries where session_id=s and kind='DM_FEATURE' and data->>'corner'='ADVERSARY');
 assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='MATERIAL')=2;
 -- Direct SQL helper invocation and foreign material resolution remain forbidden.
 begin perform public.structured_diamond_entry_v1(p,s,'DM','DM_EVENT',ev,null);raise exception 'direct helper accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_save_v1(p,s,7,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3311000-0000-4000-8000-000000000002','role','CONTEXT','reason','')));raise exception 'foreign indicator linked';exception when insufficient_privilege then null;end;
 -- Changing the source requires explicit material review before repinning.
 update public.sources set publisher='Night Owl source changed' where id='c3310000-0000-4000-8000-000000000001';
 begin perform public.structured_save_v1(p,s,7,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','entryId',f1,'data',ft));raise exception 'stale source repinned';exception when serialization_failure then null;end;
 assert (select revision from public.structured_analysis_sessions where id=s)=7;
 assert (select data->'pins' from public.structured_analysis_entries where id=f1)=(select data->'pins' from public.structured_analysis_entries where id=f2);
 -- A second role cannot read this Investigation or its journal.
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33B%');
 assert not exists(select 1 from public.structured_analysis_entries where kind in ('DM_EVENT','DM_FEATURE'));
end $$;
reset role;
