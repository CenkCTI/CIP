-- Disposable database only. All synthetic changes are rolled back.
begin;
insert into auth.users(id) values ('e1000000-0000-4000-8000-000000000001'),('e1000000-0000-4000-8000-000000000002');
insert into public.projects(id,owner_id,name,research_type) values
 ('e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','Synthetic acceptance A','CTI'),
 ('e2000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000002','Synthetic acceptance B','CTI');
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
insert into public.reports(id,project_id,author_id,title) values
 ('e3000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','Synthetic report A');
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
insert into public.reports(id,project_id,author_id,title) values
 ('e3000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000002','Synthetic report B');
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('e4000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','Synthetic source','TECHNICAL_REPORT','e1000000-0000-4000-8000-000000000001');
set local role authenticated;
do $$
declare p uuid:='e2000000-0000-4000-8000-000000000001'; r uuid:='e3000000-0000-4000-8000-000000000001';
 foreign_p uuid:='e2000000-0000-4000-8000-000000000002'; foreign_r uuid:='e3000000-0000-4000-8000-000000000002';
 basis jsonb; receipt jsonb; token text; v uuid; quality jsonb; ids text[]; d bigint; g bigint;
 j uuid; jv uuid; session_id uuid; judgment_data jsonb;
begin
 assert (select count(*) from public.reports where id in (r,foreign_r))=1;
 assert (select count(*) from public.report_materials_v1 where project_id=foreign_p)=0;
 begin perform public.read_report_basis_v1(foreign_p,foreign_r); -- invoker read must expose no data
  assert public.read_report_basis_v1(foreign_p,foreign_r) is null;
 exception when insufficient_privilege then null; end;
 select s.session_id into session_id from public.structured_save_v1(p,null,null,gen_random_uuid(),
  '{"op":"CREATE","data":{"method":"SB","title":"Synthetic session","question":"Which observations are available?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}') s;
 judgment_data:='{"title":"Synthetic judgment","statement":"","question":"Which observations are available?","questionId":null,"status":"DRAFT","confidence":null,"confidenceRationale":"","limitations":"","alternatives":"","implications":"","changeConditions":"","changeRationale":"Create a disposable test judgment.","replacementId":null,"hypotheses":[],"gaps":[],"supporting":[],"contradicting":[],"limiting":[]}'::jsonb||jsonb_build_object('sessions',jsonb_build_array(session_id));
 select judgment_id,version_id into j,jv from public.structured_judgment_receipt_v1(p,null,null,gen_random_uuid(),judgment_data);
 basis:=public.read_report_basis_v1(p,r); d:=(basis->>'draft')::bigint; g:=(basis->>'generation')::bigint;
 select t.token into strict token from public.report_materials_v1 t where t.project_id=p and t.kind='SOURCE' and t.id='e4000000-0000-4000-8000-000000000001';
 begin
  perform public.transfer_report_material_v1(p,r,d,g,0,jsonb_build_array(
   jsonb_build_object('kind','SOURCE','id','e4000000-0000-4000-8000-000000000001','token',token),
   jsonb_build_object('kind','SOURCE','id','e4000000-0000-4000-8000-000000000001','token','stale')),null,true);
  raise exception 'stale transfer succeeded';
 exception when serialization_failure then null; end;
 assert (select count(*) from public.report_references where report_id=r)=0;
 receipt:=public.transfer_report_material_v1(p,r,d,g,0,jsonb_build_array(jsonb_build_object('kind','SOURCE','id','e4000000-0000-4000-8000-000000000001','token',token)),
 '{"type":"doc","attrs":{"version":1},"content":[{"type":"paragraph","content":[{"type":"text","text":"Synthetic report"}]}]}',true);
 d:=(receipt->>'draft')::bigint; g:=(receipt->>'generation')::bigint;
 receipt:=public.change_report_basis_v1(p,r,d,g,'JUDGMENT',j,jv,'SUPPORTING');
 g:=(receipt->>'generation')::bigint;
 begin perform public.create_report_version(p,r,'x','x','x','x','x','x'); raise exception 'unchecked version succeeded';
 exception when insufficient_privilege then null; end;
 select id into strict v from public.create_checked_report_version_v1(p,r,d,g,0,
 '{"changeSummary":"Initial","executiveSummary":"Summary","keyJudgments":"Judgment","confidence":"Moderate","intelligenceGaps":"Gap","recommendations":"Review"}');
 quality:=public.read_report_quality_v1(p,r,v);
 begin perform public.publish_reviewed_report_v1(p,r,v,quality->>'fingerprint'); raise exception 'unapproved publication succeeded';
 exception when insufficient_privilege then null; end;
 begin perform public.publish_report_version(p,r,v); raise exception 'legacy bypass succeeded';
 exception when insufficient_privilege then null; end;
 select coalesce(array_agg(f->>'id' order by f->>'id'),'{}') into ids from jsonb_array_elements(quality->'findings') f where f->>'severity'='REVIEW';
 perform public.review_report_version_v1(p,r,v,quality->>'fingerprint','APPROVE',ids,'Synthetic review');
 perform public.publish_reviewed_report_v1(p,r,v,quality->>'fingerprint');
 assert (select version_status from public.report_versions where id=v)='PUBLISHED';
 assert not has_function_privilege('anon','public.review_report_version_v1(uuid,uuid,uuid,text,text,text[],text)','EXECUTE');
 assert not has_function_privilege('service_role','public.publish_reviewed_report_v1(uuid,uuid,uuid,text)','EXECUTE');
 begin
  update public.report_versions set title_snapshot='Changed' where id=v;
  if found then raise exception 'published version changed'; end if;
 exception when insufficient_privilege then null; end;
 update public.sources set title='Updated source' where id='e4000000-0000-4000-8000-000000000001';
 assert (select pins->'SOURCE:e4000000-0000-4000-8000-000000000001'->>'title' from public.report_version_production where version_id=v)='Synthetic source';
 assert (select count(*) from public.report_version_references where report_version_id=v)>0;
 perform public.structured_judgment_receipt_v1(p,j,jv,gen_random_uuid(),judgment_data||'{"title":"Updated judgment"}');
 assert (select bindings->0->>'revision_id' from public.report_version_provenance where version_id=v)=jv::text;
 assert (select bindings->0->'snapshot'->>'title' from public.report_version_provenance where version_id=v)='Synthetic judgment';
 begin update public.report_version_production set metadata='{}' where version_id=v; raise exception 'snapshot write succeeded';
 exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
 assert (select count(*) from public.report_versions where id=v)=0;
 assert (select count(*) from public.report_quality_reviews where version_id=v)=0;
 begin perform public.read_report_quality_v1(p,r,v); raise exception 'foreign review succeeded';
 exception when insufficient_privilege then null; end;
 begin perform public.publish_reviewed_report_v1(p,r,v,quality->>'fingerprint'); raise exception 'foreign publication succeeded';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
