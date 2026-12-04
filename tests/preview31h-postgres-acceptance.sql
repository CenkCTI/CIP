-- 3.1H existing canonical data sources; isolated PostgreSQL only.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; a uuid; b uuid; isolated uuid; q uuid; g uuid; f uuid; r uuid; before_count integer; meta jsonb; edge_count integer;
begin
 insert into public.investigation_questions(project_id,question,created_by) values(p,'PREVIEW31H which interpretation is supported?',auth.uid()) returning id into q;
 meta:='{"method":"SB","title":"PREVIEW31H linked analysis A","question":"Which interpretation is supported?","objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}'::jsonb||jsonb_build_object('questionId',q);
 select count(*) into before_count from public.structured_analysis_directory_v1 where project_id=p and method='SB';
 select session_id into a from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
 select session_id into b from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"KAC","title":"PREVIEW31H linked analysis B"}'));
 select session_id into isolated from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"title":"PREVIEW31H isolated analysis","questionId":null}'));
 perform public.structured_save_v1(p,a,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','RELATION','data',jsonb_build_object('sessionId',b,'type','INFORMS','reason','Recorded relationship between two analyses.')));
 select entry_id into f from public.structured_save_v1(p,a,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','INFORMATION_GAP','recordId',null,'description','PREVIEW31H missing telemetry information','reason','Collect the missing telemetry before review.','originId',null,'gapId',null)));
 select (data->>'recordId')::uuid into g from public.structured_analysis_entries where id=f;
 perform public.structured_save_v1(p,b,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','COLLECTION_REQUIREMENT','recordId',null,'description','PREVIEW31H collect endpoint telemetry','reason','Document the missing endpoint monitoring window.','originId',null,'gapId',g)));
 select (data->>'recordId')::uuid into r from public.structured_analysis_entries where session_id=b and kind='FEEDBACK';
 assert (select count(*) from public.structured_analysis_directory_v1 where project_id=p and method='SB')=before_count+2;
 assert (select count(*) from public.structured_analysis_directory_v1 where project_id=p and question_id=q)=2;
 select count(*) into edge_count from public.structured_analysis_entries where project_id=p and session_id in(a,b,isolated) and kind='RELATION' and not archived;
 assert edge_count=1;
 assert exists(select 1 from public.structured_analysis_entries where session_id=a and kind='RELATION' and data->>'sessionId'=b::text and data->>'type'='INFORMS');
 assert not exists(select 1 from public.structured_analysis_entries where session_id=isolated and kind in('RELATION','FEEDBACK'));
 assert exists(select 1 from public.collection_requirement_gap_links where project_id=p and requirement_id=r and gap_id=g);
 assert (select count(*) from public.structured_analysis_dependencies_v1 where project_id=p and session_id in(a,b) and kind='FEEDBACK' and current_basis->>'status'='OPEN')=2;
 update public.investigation_information_gaps set status='RESOLVED',resolved_at=now() where id=g;
 assert (select count(*) from public.structured_analysis_dependencies_v1 where project_id=p and session_id in(a,b) and kind='FEEDBACK' and current_basis->>'status'='OPEN')=1;
 assert (select count(*) from public.structured_analysis_entries where project_id=p and session_id in(a,b) and kind='FEEDBACK')=2;
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 assert not exists(select 1 from public.structured_analysis_directory_v1 where project_id='b2000000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.structured_analysis_dependencies_v1 where project_id='b2000000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.collection_requirement_gap_links where project_id='b2000000-0000-4000-8000-000000000001');
end $test$;
reset role;
select 'PREVIEW_31H_POSTGRES_ACCEPTED' as result;
