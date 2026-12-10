-- Independent synthetic acceptance; all writes to analysis use canonical RPC.
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('c3340000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Night Owl detection evidence','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3340000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000001','Night Owl test evidence','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('c3340000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000001','Night Owl synthetic tool-family description','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001');
insert into public.indicators(id,project_id,value,type) values
 ('c3341000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001',repeat('c334',16),'HASH'),
 ('c3341000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000001','detection.example.invalid','DOMAIN'),
 ('c3341000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000001','192.0.2.134','IP'),
 ('c3341000-0000-4000-8000-000000000004','b2000000-0000-4000-8000-000000000001','https://detection.example.invalid/artifact','URL');
insert into public.mitre_techniques(id,project_id,technique_id,technique_name,tactic) values
 ('c3342000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','T1059.001','PowerShell','Execution')
 on conflict(project_id,technique_id) do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; s uuid;s2 uuid; h uuid; dom uuid; ev uuid; te uuid; det uuid; cv uuid; pri uuid; rv integer:=1; oldrv integer; req uuid; rep boolean; meta jsonb; common jsonb; inp jsonb; cov jsonb; pr jsonb; hist jsonb; technique uuid; mt uuid; b uuid; ipmat uuid; artmat uuid; toolmat uuid; tmp uuid;
begin
 meta:='{"method":"POP","title":"PREVIEW33E Night Owl","question":"Which detection targets are supported?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
 common:='{"title":"Detection assessment","rationale":"Analyst records the assessment in this scope.","limitations":"","supporting":[],"contradicting":[],"gaps":[],"reviewOn":null}';
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
 select entry_id,revision into h,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3341000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
 select entry_id,revision into dom,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3341000-0000-4000-8000-000000000002','role','CONTEXT','reason','')));
 select entry_id,revision into ev,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3340000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 select entry_id,revision into te,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3340000-0000-4000-8000-000000000002','role','SUPPORTING','reason','')));
 inp:=common||jsonb_build_object('targetKind','HASH','targetId',h,'targetDefinition','Exact synthetic file hash match.','classificationRationale','The rule targets hash equality only.','confidence','LOW','falsePositives','','requiredTelemetry','Endpoint file hash events.','supporting',jsonb_build_array(ev));
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||'{"targetKind":"TOOL"}'::jsonb));raise exception 'hash promoted to tool';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||'{"targetKind":"BEHAVIOR"}'::jsonb));raise exception 'hash promoted to behavior';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||jsonb_build_object('targetId',dom)));raise exception 'domain classified as hash';exception when invalid_parameter_value then null;end;
 req:=gen_random_uuid();select entry_id,revision into det,rv from public.structured_save_v1(p,s,rv,req,jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp));
 select replayed into rep from public.structured_save_v1(p,s,rv-1,req,jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp));assert rep;
 assert (select data->>'tier' from public.structured_analysis_entries where id=det)='HASH';
 -- All six layers are mandatory acceptance cases in this isolated fixture.
 select id into technique from public.mitre_techniques where project_id=p and technique_id='T1059.001';
 assert technique is not null;
 select entry_id,revision into mt,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','MITRE','recordId',technique,'role','CONTEXT','reason','')));
 select entry_id,revision into b,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||jsonb_build_object('targetKind','BEHAVIOR','targetId',mt,'targetDefinition','Analyst explicitly targets a behavior pattern.','classificationRationale','Technique context is not a hash match.')));
 assert (select data->>'tier' from public.structured_analysis_entries where id=b)='TTP';
 select entry_id,revision into ipmat,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3341000-0000-4000-8000-000000000003','role','CONTEXT','reason','')));
 select entry_id,revision into artmat,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3341000-0000-4000-8000-000000000004','role','CONTEXT','reason','')));
 select entry_id,revision into toolmat,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3340000-0000-4000-8000-000000000003','role','CONTEXT','reason','')));
 select entry_id,revision into tmp,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||jsonb_build_object('targetKind','IP','targetId',ipmat,'targetDefinition','Exact synthetic network address match.','classificationRationale','Match uses a literal network address.')));
 assert (select data->>'tier' from public.structured_analysis_entries where id=tmp)='IP';
 select entry_id,revision into tmp,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||jsonb_build_object('targetKind','DOMAIN','targetId',dom,'targetDefinition','Exact synthetic domain equality.','classificationRationale','Rule targets a domain name.')));
 assert (select data->>'tier' from public.structured_analysis_entries where id=tmp)='DOMAIN';
 select entry_id,revision into tmp,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||jsonb_build_object('targetKind','NETWORK_ARTIFACT','targetId',artmat,'targetDefinition','Specific synthetic URL path artifact.','classificationRationale','Match targets a URL artifact rather than domain alone.')));
 assert (select data->>'tier' from public.structured_analysis_entries where id=tmp)='ARTIFACTS';
 select entry_id,revision into tmp,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',inp||jsonb_build_object('targetKind','TOOL','targetId',toolmat,'targetDefinition','Analyst-described tool-family characteristics, not hash equality.','classificationRationale','Rule targets the family characteristics in the technical report.')));
 assert (select data->>'tier' from public.structured_analysis_entries where id=tmp)='TOOLS';
 assert (select count(distinct data->>'tier') from public.structured_analysis_entries where session_id=s and kind='POP_DETECTION' and not archived)=6;
 cov:=common||jsonb_build_object('detectionId',det,'lifecycle','PROPOSED','coverage','UNKNOWN','scope','Synthetic endpoint population only.','telemetryStatus','UNKNOWN','availableTelemetry','','missingTelemetry','','testOn',null,'testScope','','testResult',null,'testEvidence','[]'::jsonb);
 select entry_id,revision into cv,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_COVERAGE_REVIEW','data',cov));
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',cv,'kind','POP_COVERAGE_REVIEW','data',cov||'{"coverage":"VERIFIED"}'::jsonb));raise exception 'proposed verified';exception when invalid_parameter_value then null;end;
 cov:=cov||jsonb_build_object('lifecycle','TESTED','coverage','VERIFIED','scope','Synthetic endpoint scope only.','telemetryStatus','ADEQUATE','availableTelemetry','Scoped file hash events.','testOn','2026-12-02','testScope','Scoped synthetic test result.','testResult','PASS','supporting',jsonb_build_array(ev),'testEvidence',jsonb_build_array(te));
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',cv,'kind','POP_COVERAGE_REVIEW','data',cov||'{"testResult":"FAIL"}'::jsonb));raise exception 'failed test verified';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',cv,'kind','POP_COVERAGE_REVIEW','data',cov||'{"telemetryStatus":"UNKNOWN"}'::jsonb));raise exception 'unknown telemetry verified';exception when invalid_parameter_value then null;end;
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',cv,'kind','POP_COVERAGE_REVIEW','data',cov));
 assert (select data->>'coverage' from public.structured_analysis_entries where id=cv)='VERIFIED';
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_COVERAGE_REVIEW','data',cov));raise exception 'duplicate coverage';exception when unique_violation then null;end;
 pr:=common||jsonb_build_object('detectionId',det,'friction','LOW','relevance','HIGH','effort','LOW','priority','HIGH','supporting',jsonb_build_array(ev));
 select entry_id,revision into pri,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_PRIORITY','data',pr));
 assert (select data->>'priority' from public.structured_analysis_entries where id=pri)='HIGH';
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','COLLECTION_REQUIREMENT','recordId',null,'description','Collect scoped detection test and endpoint visibility evidence','reason','Analyst needs independent coverage evidence.','originId',b,'gapId',null)));
 assert exists(select 1 from public.structured_analysis_entries where session_id=s and kind='FEEDBACK' and data->>'originId'=b::text);
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','POP_DETECTION','entryId',det));raise exception 'orphan review';exception when invalid_parameter_value then null;end;
 oldrv:=rv;hist:=public.structured_history_read_v1(p,'SESSION',s,rv);
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',det,'kind','POP_DETECTION','data',inp||'{"rationale":"Analyst revised the detection rationale."}'::jsonb));
 assert hist=public.structured_history_read_v1(p,'SESSION',s,oldrv);
 assert (select (data->'recordPins'->0->>'revision')::int from public.structured_analysis_entries where id=cv)<(select revision from public.structured_analysis_entries where id=det);
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',ev,'kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3340000-0000-4000-8000-000000000001','role','SUPPORTING','reason','Reviewed material after parent assessment.')));
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',cv,'kind','POP_COVERAGE_REVIEW','data',cov));raise exception 'stale detection basis repinned';exception when serialization_failure then null;end;
 assert hist=public.structured_history_read_v1(p,'SESSION',s,oldrv);
 select session_id into s2 from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"title":"PREVIEW33E other portfolio"}'::jsonb));
 begin perform public.structured_save_v1(p,s2,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_COVERAGE_REVIEW','data',cov||'{"lifecycle":"PROPOSED","coverage":"UNKNOWN","telemetryStatus":"UNKNOWN","availableTelemetry":"","testOn":null,"testScope":"","testResult":null,"testEvidence":[],"supporting":[]}'::jsonb));raise exception 'foreign detection accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_save_v1(p,s,rv-1,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',pri,'kind','POP_PRIORITY','data',pr));raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 begin perform public.structured_pyramid_entry_v1(p,s,'POP','POP_DETECTION',inp,null);raise exception 'direct helper accepted';exception when insufficient_privilege then null;end;
 assert (select revision from public.structured_analysis_sessions where id=s)=rv;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33E%');
 assert not exists(select 1 from public.structured_analysis_entries where kind in ('POP_DETECTION','POP_COVERAGE_REVIEW','POP_PRIORITY'));
end $$;
reset role;
