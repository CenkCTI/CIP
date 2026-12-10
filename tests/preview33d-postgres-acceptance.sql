-- Independent synthetic acceptance; no live database data.
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('c3330000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Night Owl observation evidence','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3330000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000001','Night Owl telemetry coverage evidence','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3330000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000001','Night Owl scoped control test evidence','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3330000-0000-4000-8000-000000000004','b2000000-0000-4000-8000-000000000002','Other owner evidence','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000002');
insert into public.timeline_events(id,project_id,event_name,event_date,time_precision,time_label) values
 ('c3331000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic investigation event','2026-12-01T10:15:00Z','APPROXIMATE','Approximately early December');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; p2 uuid:='b2000000-0000-4000-8000-000000000002'; s uuid;s2 uuid; obs uuid; tel uuid; tst uuid; ti uuid; a uuid; n uuid; u uuid; c uuid; req uuid; rep boolean;rv integer:=1; meta jsonb; common jsonb; ph jsonb; ctl jsonb; h jsonb; oldrv integer;
begin
 meta:='{"method":"CKC","title":"PREVIEW33D Night Owl","question":"Which stages are evidenced?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
 common:='{"title":"Stage assessment","rationale":"Analyst records independent assessment.","limitations":"","supporting":[],"contradicting":[],"gaps":[],"context":[]}';
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
 select entry_id,revision into obs,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3330000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 select entry_id,revision into tel,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3330000-0000-4000-8000-000000000002','role','SUPPORTING','reason','')));
 select entry_id,revision into tst,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3330000-0000-4000-8000-000000000003','role','SUPPORTING','reason','')));
 select entry_id,revision into ti,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','TIMELINE_EVENT','recordId','c3331000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
 ph:=common||'{"phase":"RECONNAISSANCE","status":"UNKNOWN","confidence":null,"observedFrom":null,"observedThrough":null,"coverage":"UNKNOWN","telemetry":"","telemetryEvidence":[]}'::jsonb;
 req:=gen_random_uuid(); select entry_id,revision into u,rv from public.structured_save_v1(p,s,rv,req,jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph));
 select replayed into rep from public.structured_save_v1(p,s,rv-1,req,jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph));assert rep;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph));raise exception 'duplicate phase accepted';exception when unique_violation then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph||'{"phase":"DELIVERY","status":"NOT_OBSERVED","confidence":"LOW"}'::jsonb));raise exception 'unsupported negative assessment';exception when invalid_parameter_value then null;end;
 select entry_id,revision into a,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph||jsonb_build_object('phase','EXPLOITATION','status','OBSERVED','confidence','LOW','supporting',jsonb_build_array(obs),'context',jsonb_build_array(ti))));
 assert (select data->'timelinePins'->0->>'precision' from public.structured_analysis_entries where id=a)='APPROXIMATE';
 assert (select data->'timelinePins'->0->>'label' from public.structured_analysis_entries where id=a)='Approximately early December';
 select entry_id,revision into n,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph||jsonb_build_object('phase','DELIVERY','status','NOT_OBSERVED','confidence','LOW','observedFrom','2026-12-01T10:00:00Z','observedThrough','2026-12-01T11:00:00Z','coverage','ADEQUATE','telemetry','Scoped mail gateway logs for one hour.','telemetryEvidence',jsonb_build_array(tel))));
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph||'{"phase":"INSTALLATION","status":"NOT_APPLICABLE","rationale":"No malware installation in this synthetic scenario."}'::jsonb));
 assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='CKC_PHASE_ASSESSMENT')=4;
 assert (select data->>'status' from public.structured_analysis_entries where id=u)='UNKNOWN';
 assert not exists(select 1 from public.structured_analysis_entries where session_id=s and kind='CKC_PHASE_ASSESSMENT' and data->>'phase'='WEAPONIZATION');
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',n,'kind','CKC_PHASE_ASSESSMENT','data',ph||jsonb_build_object('phase','DELIVERY','status','NOT_OBSERVED','confidence','LOW','observedFrom','2026-12-01','observedThrough','2026-12-01','coverage','ADEQUATE','telemetry','Scoped mail gateway logs.','telemetryEvidence',jsonb_build_array(tel))));raise exception 'empty negative window accepted';exception when invalid_parameter_value then null;end;
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_ACTIVITY','data',common||jsonb_build_object('phase','EXPLOITATION','status','OBSERVED','confidence','LOW','supporting',jsonb_build_array(obs),'from',null,'through',null)));
 ctl:=common||'{"title":"Scoped log detection","phase":"EXPLOITATION","action":"DETECT","lifecycle":"PROPOSED","coverage":"UNKNOWN","scope":"Synthetic appliance population only.","telemetry":"","testOn":null,"testScope":"","testResult":null,"testEvidence":[]}'::jsonb;
 select entry_id,revision into c,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_CONTROL','data',ctl));
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',c,'kind','CKC_CONTROL','data',ctl||'{"coverage":"VERIFIED"}'::jsonb));raise exception 'untested verified control accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',c,'kind','CKC_CONTROL','data',ctl||jsonb_build_object('lifecycle','TESTED','coverage','VERIFIED','supporting',jsonb_build_array(obs),'testOn','2026-12-02','testScope','Scoped appliance test.','testResult','FAIL','testEvidence',jsonb_build_array(tst),'telemetry','Synthetic gateway logs.')));raise exception 'failed test shown verified';exception when invalid_parameter_value then null;end;
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',c,'kind','CKC_CONTROL','data',ctl||jsonb_build_object('lifecycle','TESTED','coverage','VERIFIED','supporting',jsonb_build_array(obs),'testOn','2026-12-02','testScope','Scoped appliance test.','testResult','PASS','testEvidence',jsonb_build_array(tst),'telemetry','Synthetic gateway logs.')));
 assert (select data->>'coverage' from public.structured_analysis_entries where id=c)='VERIFIED';
 oldrv:=rv;h:=public.structured_history_read_v1(p,'SESSION',s,rv);
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',tst,'kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3330000-0000-4000-8000-000000000003','role','SUPPORTING','reason','Explicitly reviewed test evidence.')));
 assert h=public.structured_history_read_v1(p,'SESSION',s,oldrv);
 update public.timeline_events set time_label='Changed approximate window' where id='c3331000-0000-4000-8000-000000000001';
 assert (select data->'timelinePins'->0->>'label' from public.structured_analysis_entries where id=a)='Approximately early December';
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',a,'kind','CKC_PHASE_ASSESSMENT','data',ph||jsonb_build_object('phase','EXPLOITATION','status','OBSERVED','confidence','LOW','supporting',jsonb_build_array(obs),'context',jsonb_build_array(ti))));raise exception 'stale timeline repinned';exception when serialization_failure then null;end;
 assert h=public.structured_history_read_v1(p,'SESSION',s,oldrv);
 assert (select data->'pins' from public.structured_analysis_entries where id=c)@>jsonb_build_array(jsonb_build_object('id',tst,'revision',4));
 begin perform public.structured_save_v1(p,s,rv-1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_ACTIVITY','data',common||jsonb_build_object('phase','EXPLOITATION','status','OBSERVED','confidence','LOW','supporting',jsonb_build_array(obs),'from',null,'through',null)));raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 select session_id into s2 from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"title":"PREVIEW33D other chain"}'::jsonb));
 begin perform public.structured_save_v1(p,s2,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',ph||jsonb_build_object('phase','EXPLOITATION','status','OBSERVED','confidence','LOW','supporting',jsonb_build_array(obs))));raise exception 'foreign session evidence accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3330000-0000-4000-8000-000000000004','role','SUPPORTING','reason','')));raise exception 'foreign project material accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_kill_chain_entry_v1(p,s,'CKC','CKC_PHASE_ASSESSMENT',ph,null);raise exception 'direct helper accepted';exception when insufficient_privilege then null;end;
 assert (select revision from public.structured_analysis_sessions where id=s)=rv;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33D%');
 assert not exists(select 1 from public.structured_analysis_entries where kind in ('CKC_PHASE_ASSESSMENT','CKC_ACTIVITY','CKC_CONTROL'));
end $$;
reset role;
