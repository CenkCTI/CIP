-- Independent canonical evidence fixture, no real-world action.
insert into public.evidence(id,project_id,collected_by,title,type,source_url) values
 ('c3350000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','Cross-model canonical evidence','ARTICLE','https://fixture.example.invalid/preview33f');
insert into public.indicators(id,project_id,value,type) values
 ('c3351000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001',repeat('c335',16),'HASH');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $foreign$
declare p uuid:='b2000000-0000-4000-8000-000000000002'; s uuid; e uuid;
begin
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),'{"op":"CREATE","data":{"method":"DM","title":"PREVIEW33F foreign project","question":"Which foreign event is available?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),'{"op":"ENTRY","kind":"DM_EVENT","data":{"title":"Foreign synthetic event","status":"DRAFT","confidence":null,"rationale":"","supporting":[],"contradicting":[],"gaps":[],"from":null,"through":null,"phase":"UNKNOWN","result":"UNKNOWN","direction":"","methodology":"","resources":"","technology":"","socioPolitical":"","limitations":""}}');
 perform set_config('preview33f.foreign_session',s::text,false);
 perform set_config('preview33f.foreign_event',e::text,false);
end $foreign$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; dm uuid; ck uuid; po uuid; ach uuid; a uuid; b uuid; c uuid; h uuid; ev uuid; ph uuid; det uuid; l uuid; ae uuid; r integer; pr integer; dr integer; cr integer; meta jsonb; common jsonb; input jsonb; req uuid; replay boolean; hist jsonb; saved integer; j uuid; jv uuid; judgment_input jsonb; original_binding jsonb;
begin
 meta:='{"title":"PREVIEW33F shared evidence","question":"Which shared evidence supports the assessment?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
 common:='{"title":"Explicit assessment","rationale":"Analyst records the assessment in this scope.","limitations":"","supporting":[],"contradicting":[],"gaps":[]}';
 select session_id into dm from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"DM"}'));
 select session_id into ck from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"CKC"}'));
 select session_id into po from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"POP"}'));
 select entry_id into a from public.structured_save_v1(p,dm,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','EVIDENCE','recordId','c3350000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 select entry_id into b from public.structured_save_v1(p,ck,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','EVIDENCE','recordId','c3350000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 select entry_id into c from public.structured_save_v1(p,po,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','EVIDENCE','recordId','c3350000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 select entry_id,revision into ev,dr from public.structured_save_v1(p,dm,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',common||jsonb_build_object('supporting',jsonb_build_array(a),'confidence','LOW','status','DRAFT','from',null,'through',null,'phase','UNKNOWN','result','UNKNOWN','direction','','methodology','','resources','','technology','','socioPolitical','')));
 select entry_id,revision into ph,cr from public.structured_save_v1(p,ck,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','CKC_PHASE_ASSESSMENT','data',common||jsonb_build_object('supporting',jsonb_build_array(b),'phase','EXPLOITATION','status','OBSERVED','confidence','LOW','observedFrom',null,'observedThrough',null,'coverage','UNKNOWN','telemetry','','telemetryEvidence','[]'::jsonb,'context','[]'::jsonb)));
 select entry_id,revision into h,pr from public.structured_save_v1(p,po,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3351000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
 select entry_id,revision into det,pr from public.structured_save_v1(p,po,pr,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','data',common||jsonb_build_object('supporting',jsonb_build_array(c),'targetKind','HASH','targetId',h,'targetDefinition','Exact synthetic file hash equality.','classificationRationale','The target is hash equality.','confidence','LOW','falsePositives','','requiredTelemetry','Endpoint file hash events.','reviewOn',null)));
 assert (select count(*) from public.evidence where id='c3350000-0000-4000-8000-000000000001')=1;
 assert (select count(*) from public.structured_analysis_entries where project_id=p and kind='MATERIAL' and data->>'recordId'='c3350000-0000-4000-8000-000000000001')=3;
 input:=jsonb_build_object('title','Phase and detection link','phaseId',ph,'targetSessionId',po,'targetId',det,'targetKind','POP_DETECTION','expectedPhaseRevision',cr,'expectedTargetRevision',pr,'rationale','Analyst explicitly assigns this detection to exploitation.','supporting',jsonb_build_array(b));
 begin perform public.structured_save_v1(p,ck,cr,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input||jsonb_build_object('expectedTargetRevision',pr-1)));raise exception 'stale endpoint accepted';exception when serialization_failure then null;end;
 begin perform public.structured_save_v1(p,ck,cr,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input||jsonb_build_object('targetSessionId',dm)));raise exception 'wrong target session accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_save_v1(p,ck,cr,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input||jsonb_build_object('targetSessionId',current_setting('preview33f.foreign_session'),'targetId',current_setting('preview33f.foreign_event'),'targetKind','DM_EVENT','expectedTargetRevision',2)));raise exception 'foreign project endpoint accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_save_v1(p,ck,cr,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input||jsonb_build_object('supporting',jsonb_build_array(a))));raise exception 'foreign session material accepted';exception when invalid_parameter_value then null;end;
 req:=gen_random_uuid();select entry_id,revision into l,r from public.structured_save_v1(p,ck,cr,req,jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input));
 select replayed into replay from public.structured_save_v1(p,ck,cr,req,jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input));assert replay;
 assert (select data->>'tier' from public.structured_analysis_entries where id=l)='HASH';
 begin perform public.structured_save_v1(p,ck,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input));raise exception 'duplicate link accepted';exception when unique_violation then null;end;
 select revision into r from public.structured_save_v1(p,ck,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','data',input||jsonb_build_object('targetSessionId',dm,'targetId',ev,'targetKind','DM_EVENT','expectedTargetRevision',dr,'title','Phase and Diamond event link')));
 assert (select count(*) from public.structured_analysis_entries where session_id=ck and kind='INTRUSION_LINK')=2;
 select revision into r from public.structured_save_v1(p,ck,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','COLLECTION_REQUIREMENT','recordId',null,'description','Collect scoped cross-model detection validation evidence','reason','Analyst needs independent coverage evidence.','originId',l,'gapId',null)));
 select session_id into ach from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"ACH"}'));
 select entry_id into ae from public.structured_save_v1(p,ach,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','EVIDENCE','recordId','c3350000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 perform public.structured_save_v1(p,ach,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_EVIDENCE','data',jsonb_build_object('statement','Analyst records a shared evidence observation.','rationale','Evidence is relevant to competing explanations.','diagnosticity','NOT_ASSESSED','diagnosticRationale','','material',jsonb_build_array(ae),'order',0)));
 judgment_input:=jsonb_build_object('title','PREVIEW33F shared judgment','statement','','question','What does the shared evidence establish?','questionId',null,'status','DRAFT','confidence',null,'confidenceRationale','','limitations','','alternatives','','implications','','changeConditions','','changeRationale','Analyst explicitly selects saved basis.','replacementId',null,'sessions',jsonb_build_array(ck),'hypotheses','[]'::jsonb,'gaps','[]'::jsonb,'supporting',jsonb_build_array(l,ev,det,b),'contradicting','[]'::jsonb,'limiting','[]'::jsonb);
 select judgment_id,version_id into j,jv from public.structured_judgment_receipt_v1(p,null,null,gen_random_uuid(),judgment_input);
 assert (select count(*) from public.structured_judgment_basis where judgment_id=j and version_id=jv)=5;
 select binding into original_binding from public.structured_judgment_basis where judgment_id=j and version_id=jv and record_id=l and role='SUPPORTING';
 assert original_binding->>'type'='INTRUSION_LINK';
 assert public.structured_judgment_live_v1(p,'SUPPORTING',current_setting('preview33f.foreign_event')::uuid) is null;
 assert (select review_required from public.structured_judgment_current_v1 where judgment_id=j)=false;
 -- An external detection revision changes the CKC link's live dependency signature without touching its saved revision.
 select revision into pr from public.structured_save_v1(p,po,pr,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','POP_DETECTION','entryId',det,'data',common||jsonb_build_object('supporting',jsonb_build_array(c),'targetKind','HASH','targetId',h,'targetDefinition','Exact synthetic file hash equality.','classificationRationale','The target is hash equality.','confidence','LOW','falsePositives','','requiredTelemetry','Endpoint file hash events.','reviewOn',null,'rationale','Analyst revises external detection scope.')));
 assert (select review_required from public.structured_judgment_current_v1 where judgment_id=j);
 assert original_binding is distinct from public.structured_judgment_live_v1(p,'SUPPORTING',l);
 assert original_binding=(select binding from public.structured_judgment_basis where judgment_id=j and version_id=jv and record_id=l and role='SUPPORTING');
 saved:=r;hist:=public.structured_history_read_v1(p,'SESSION',ck,r);
 update public.evidence set title='Changed shared canonical evidence' where id='c3350000-0000-4000-8000-000000000001';
 begin perform public.structured_save_v1(p,ck,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','INTRUSION_LINK','entryId',l,'data',input||jsonb_build_object('expectedTargetRevision',pr)));raise exception 'stale evidence silently repinned';exception when serialization_failure then null;end;
 assert hist=public.structured_history_read_v1(p,'SESSION',ck,saved);
 begin perform public.structured_intrusion_link_v1(p,ck,'CKC','INTRUSION_LINK',input,null);raise exception 'direct helper accessible';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $isolation$ begin
 assert not exists(select 1 from public.structured_analysis_entries where kind='INTRUSION_LINK');
 assert not exists(select 1 from public.structured_judgment_current_v1 where title='PREVIEW33F shared judgment');
end $isolation$;
reset role;
