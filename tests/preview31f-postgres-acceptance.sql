-- Existing immutable writer and feedback transaction; disposable database only.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; v_source uuid:='b3000000-0000-4000-8000-000000000001';
 s uuid; m uuid; a uuid; b uuid; o uuid; rev integer:=1; d jsonb; definition jsonb; saved jsonb; req uuid:=gen_random_uuid();
begin
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
 '{"op":"CREATE","data":{"method":"ISC","title":"PREVIEW31F manual monitoring fixture","question":"Which developments change the analysis?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 select entry_id into m from public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',v_source,'role','CONTEXT','reason','')));
 rev:=rev+1;
 definition:='{"title":"Synthetic signpost","description":"Review recorded authentication events.","baseline":"Initial report only","expected":"Additional report","trigger":"Another independently corroborated event.","window":"Weekly review","implications":"Revisit alternatives","alternatives":"Incomplete monitoring","reviewOn":"2026-01-01","hypothesisId":null,"assumptionId":null}'::jsonb||jsonb_build_object('monitoring',jsonb_build_array(m));
 select entry_id into a from public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','SIGNPOST','data',definition));
 rev:=rev+1;
 select entry_id into b from public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','SIGNPOST','data',definition||'{"title":"Synthetic uncovered signpost","monitoring":[]}'));
 rev:=rev+1;
 d:='{"observedOn":"2026-12-01","from":null,"through":null,"observed":"Synthetic report without complete coverage.","coverage":"UNKNOWN","coverageNotes":"No complete monitoring record is available.","state":"UNKNOWN","triggerState":"UNKNOWN","rationale":"Insufficient coverage for a negative conclusion.","implications":"","material":[]}'::jsonb||jsonb_build_object('signpostId',a);
 begin
  perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d||'{"state":"NOT_OBSERVED"}'));
  raise exception 'unsupported negative accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d||'{"triggerState":"NOT_MET","coverage":"ADEQUATE"}'));
  raise exception 'negative trigger without window accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d||jsonb_build_object('signpostId',b,'state','NOT_OBSERVED','coverage','ADEQUATE','from','2026-11-25','through','2026-12-01')));
  raise exception 'negative without monitoring sources accepted';
 exception when invalid_parameter_value then null;end;
 select entry_id into o from public.structured_save_v1(p,s,rev,req,jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d));
 assert (select replayed from public.structured_save_v1(p,s,rev,req,jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d)));
 rev:=rev+1;
 select data into saved from public.structured_analysis_entries where id=o;
 perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d||'{"from":"2026-11-25","through":"2026-12-01","coverage":"ADEQUATE","state":"NOT_OBSERVED","triggerState":"NOT_MET"}'));
 rev:=rev+1;
 perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d||'{"observedOn":"2026-11-30","from":"2026-11-29","through":"2026-12-03","coverage":"PARTIAL","state":"PARTIALLY_OBSERVED","triggerState":"PARTIAL"}'));
 rev:=rev+1;
 perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','SIGNPOST','entryId',a,'data',definition||'{"trigger":"Revised corroboration criterion for the same signpost."}'));
 rev:=rev+1;
 assert (select data from public.structured_analysis_entries where id=o)=saved;
 assert exists(select 1 from public.structured_analysis_revisions where session_id=s and revision=(saved->>'signpostRevision')::int and change->'entry'->>'id'=a::text);
 begin
  perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','entryId',o,'data',d));
  raise exception 'immutable observation rewritten';
 exception when invalid_parameter_value then null;end;
 perform public.structured_save_v1(p,s,rev,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','COLLECTION_REQUIREMENT','recordId',null,'description','PREVIEW31F obtain complete monitoring logs.','reason','Documented coverage is incomplete; collect the missing window.','originId',o,'gapId',null)));
 assert exists(select 1 from public.structured_analysis_entries where session_id=s and kind='FEEDBACK' and data->>'originId'=o::text);
 assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='OBSERVATION')=3;
 assert (select overdue from public.structured_signpost_dependencies_v1 where id=a);
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 assert not exists(select 1 from public.structured_analysis_entries where project_id='b2000000-0000-4000-8000-000000000001' and kind='OBSERVATION');
end $test$;
reset role;
select 'PREVIEW_31F_POSTGRES_ACCEPTED' as result;
