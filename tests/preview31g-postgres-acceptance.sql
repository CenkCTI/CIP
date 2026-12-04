-- Canonical reviewed judgment and immutable role-specific basis. Disposable DB.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; src uuid:='b3000000-0000-4000-8000-000000000001';
 s1 uuid; s2 uuid; m1 uuid; m2 uuid; finding uuid; j uuid; v1 uuid; v2 uuid; v3 uuid; h uuid; hv uuid; d jsonb; pin jsonb; before_data jsonb;
begin
 select session_id into s1 from public.structured_save_v1(p,null,null,gen_random_uuid(),
 '{"op":"CREATE","data":{"method":"SB","title":"PREVIEW31G alternatives","question":"Which explanation fits the reported event?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 select session_id into s2 from public.structured_save_v1(p,null,null,gen_random_uuid(),
 '{"op":"CREATE","data":{"method":"ACH","title":"PREVIEW31G hypothesis comparison","question":"Which competing explanations remain plausible?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 select entry_id into m1 from public.structured_save_v1(p,s1,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',src,'role','CONTEXT','reason','')));
 select entry_id into m2 from public.structured_save_v1(p,s2,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',src,'role','CONTEXT','reason','')));
 select entry_id into finding from public.structured_save_v1(p,s2,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FINDING','data',
 jsonb_build_object('type','INFORMATION_LIMITATION','title','Synthetic alternative remains plausible','statement','The available information cannot exclude a benign explanation.','rationale','A limited record supports several interpretations.','limitations','Coverage is incomplete.','supporting',jsonb_build_array(m2),'contradicting','[]'::jsonb,'objects','[]'::jsonb)));
 select hypothesis_id,version_id into h,hv from public.save_analytic_hypothesis_v1(p,null,'Synthetic competing explanation','The synthetic event could result from authorized activity.','Independent authorization records would test this explanation.','OPEN','Recorded analyst alternative for the fixture.',null,gen_random_uuid());
 d:='{"title":"PREVIEW31G reviewed synthetic judgment","statement":"The available evidence does not establish whether activity was authorized.","question":"Was the synthetic activity authorized?","questionId":null,"status":"DRAFT","confidence":null,"confidenceRationale":"","limitations":"Monitoring coverage is incomplete.","alternatives":"An approved task remains plausible.","implications":"Collect additional authorization records.","changeConditions":"Independent records could change the assessment.","changeRationale":"Initial draft of the synthetic assessment.","replacementId":null,"gaps":[]}'::jsonb||
 jsonb_build_object('sessions',jsonb_build_array(s1,s2),'hypotheses',jsonb_build_array(h),'supporting',jsonb_build_array(m1),'contradicting',jsonb_build_array(finding),'limiting',jsonb_build_array(m2));
 select judgment_id,version_id into j,v1 from public.structured_judgment_receipt_v1(p,null,null,gen_random_uuid(),d);
 d:=d||'{"status":"IN_REVIEW","confidence":"LOW","confidenceRationale":"Incomplete coverage prevents a stronger conclusion.","changeRationale":"Inspect all explicit analytical basis relationships."}';
 select version_id into v2 from public.structured_judgment_receipt_v1(p,j,v1,gen_random_uuid(),d);
 d:=d||'{"status":"REVIEWED","changeRationale":"Reviewed the saved basis and the limitations."}';
 select version_id into v3 from public.structured_judgment_receipt_v1(p,j,v2,gen_random_uuid(),d);
 assert (select count(*) from public.structured_judgment_basis where version_id=v3)=6;
 assert (select count(*) from public.structured_judgment_basis where version_id=v3 and role='SESSION')=2;
 assert exists(select 1 from public.structured_judgment_basis where version_id=v3 and role='CONTRADICTING' and record_id=finding);
 assert not (select review_required from public.structured_judgment_current_v1 where judgment_id=j);
 select data into before_data from public.structured_judgment_revisions where id=v3;
 select binding into pin from public.structured_judgment_basis where version_id=v3 and role='HYPOTHESIS';
 perform public.save_analytic_hypothesis_v1(p,h,'Synthetic revised alternative','The revised synthetic event might be authorized maintenance.','Independent approval records would test the revised explanation.','TESTING','A revised analyst alternative for the fixture.',hv,gen_random_uuid());
 assert (select review_required from public.structured_judgment_current_v1 where judgment_id=j);
 assert exists(select 1 from public.structured_judgment_dependencies_v1 where version_id=v3 and role='HYPOTHESIS' and binding is distinct from current_binding);
 assert (select binding from public.structured_judgment_basis where version_id=v3 and role='HYPOTHESIS')=pin;
 assert (select data from public.structured_judgment_revisions where id=v3)=before_data;
 assert (select confidence from public.structured_judgment_current_v1 where judgment_id=j)='LOW';
 assert (select count(*) from public.structured_judgment_revisions where judgment_id=j)=3;
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 assert not exists(select 1 from public.structured_judgment_basis where project_id='b2000000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.structured_judgment_dependencies_v1 where project_id='b2000000-0000-4000-8000-000000000001');
end $test$;
reset role;
select 'PREVIEW_31G_POSTGRES_ACCEPTED' as result;
