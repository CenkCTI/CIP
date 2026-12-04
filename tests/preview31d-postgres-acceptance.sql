-- Run only against the full disposable migration-chain fixture.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; v_source uuid:='b3000000-0000-4000-8000-000000000001';
 v_annotation uuid:='b5000000-0000-4000-8000-000000000001'; annotation2 uuid:='b5000000-0000-4000-8000-000000000002';
 s uuid; e uuid; a uuid; d uuid; c uuid; x uuid; y uuid; scope_revision integer:=4; old jsonb; live jsonb; legacy jsonb; page1 jsonb; page2 jsonb; q jsonb; g text; fam text; n bigint;
 provenance text; expected_context jsonb;
begin
 select source_claim_id,assertion_id into c,x from public.create_source_claim_from_annotation(p,v_annotation,'Synthetic authentication observation','OTHER','ASSERTS',null,'ANALYST_MAPPED');
 y:=public.link_source_claim_from_annotation(p,annotation2,c,'ASSERTS',null,'ANALYST_MAPPED');
 select jsonb_build_object('fromAssertionUpdatedAt',a.updated_at,'toAssertionUpdatedAt',b.updated_at,'claimUpdatedAt',cc.updated_at,
  'fromAnnotationUpdatedAt',fa.updated_at,'toAnnotationUpdatedAt',ta.updated_at,'fromSourceUpdatedAt',fs.updated_at,'toSourceUpdatedAt',ts.updated_at)
 into expected_context from public.source_claim_assertions a join public.source_claim_assertions b on b.id=y
 join public.source_claims cc on cc.id=a.source_claim_id join public.source_annotations fa on fa.id=a.source_annotation_id
 join public.source_annotations ta on ta.id=b.source_annotation_id join public.sources fs on fs.id=fa.source_id join public.sources ts on ts.id=ta.source_id where a.id=x;
 perform public.save_assertion_lineage_review_v1(p,x,y,'CITES','Synthetic repeat reporting cites the original source; not independent.',null,gen_random_uuid(),expected_context);
 perform public.save_source_reliability_review_v1(p,v_source,'F','Synthetic source reliability cannot be judged.','ADMIRALTY_SOURCE_V1',null,gen_random_uuid());
 select q.provenance into provenance from public.annotation_credibility_current_v1 q where q.project_id=p and q.annotation_id=v_annotation;
 perform public.save_annotation_credibility_review_v1(p,v_annotation,6,'Synthetic information credibility cannot be judged.','ADMIRALTY_ANNOTATION_V1',null,provenance,gen_random_uuid());
 begin
  perform public.save_annotation_credibility_review_v1(p,annotation2,1,'Grade one is not permitted for annotation reviews.','ADMIRALTY_ANNOTATION_V1',null,provenance,gen_random_uuid());
  raise exception 'Annotation grade one accepted';
 exception when invalid_parameter_value then null;end;
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
  '{"op":"CREATE","data":{"method":"QIC","title":"PREVIEW31D fixture quality review","question":"Are the synthetic records sufficient?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',v_source,'role','CONTEXT','reason','')));
 select entry_id into a from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','ANNOTATION','recordId',v_annotation,'role','CONTEXT','reason','')));
 perform public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_SCOPE','data',jsonb_build_object('scope','SELECTED','material',jsonb_build_array(e,a),'definition','Review the full synthetic source and selected annotation.')));
 old:=public.structured_qic_snapshot_v1(p,s,'SELECTED',array[e,a]);
 legacy:=public.test_qic_legacy_snapshot_v1(p,s,'SELECTED',array[e,a]);
 if old is distinct from legacy then raise exception 'Legacy snapshot/token changed: % <> %',old,legacy;end if;
 if public.structured_qic_snapshot_v1(p,s,'INVESTIGATION','{}'::uuid[]) is distinct from public.test_qic_legacy_snapshot_v1(p,s,'INVESTIGATION','{}'::uuid[]) then raise exception 'Investigation snapshot changed';end if;
 assert old->'counts'->'source'->>'F'='1','source dedup/F grade';
 assert old->'counts'->'annotation'->>'6'='1','annotation grade 6 preserved';
 assert old->'counts'->'lineage'->>'CITES'='1','recorded lineage included';
 assert old->>'eligibleIndependent'='0','citation not independent';
 page1:=public.structured_qic_drilldown_v1(p,s,scope_revision,old->>'token','annotation',null,1);
 page2:=public.structured_qic_drilldown_v1(p,s,scope_revision,old->>'token','annotation',null,2);
 assert page1->>'status'='ready' and jsonb_array_length(page1->'rows')=20;
 assert (page2->>'total')::int>=30 and jsonb_array_length(page2->'rows')>=10;
 assert not exists(select 1 from jsonb_array_elements(page1->'rows') as p1(item) join jsonb_array_elements(page2->'rows') as p2(item) on p1.item->>'id'=p2.item->>'id');
 for fam in select key from jsonb_each(old->'counts') loop
  for g,n in select key,value::text::bigint from jsonb_each(old->'counts'->fam) loop
   q:=public.structured_qic_drilldown_v1(p,s,scope_revision,old->>'token',fam,g,1);
   assert (q->>'total')::bigint=n and q->>'status'='ready','exact grade reconciliation';
   assert not exists(select 1 from jsonb_array_elements(q->'rows') r where r->>'grade'<>g);
  end loop;
 end loop;
 q:=public.structured_qic_drilldown_v1(p,s,scope_revision,old->>'token','lineage','CITES',1);
 assert q->'rows'->0->'detail'->>'fromAssertionId'=x::text and q->'rows'->0->'detail'->>'toAssertionId'=y::text;
 assert q->'rows'->0->'detail'->>'usableIndependent'='false';
 select entry_id into d from public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_DIMENSION','data',jsonb_build_object('dimension','INFORMATION_SUFFICIENCY','state','PARTIAL','rationale','The source provides only a partial window.','limitations','Coverage is missing.','reviewOn',null,'material',jsonb_build_array(a))));
end $test$;
-- Separate transaction: source updated_at must be later than the review.
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; v_source uuid:='b3000000-0000-4000-8000-000000000001';
 s uuid; e uuid; a uuid; d uuid; scope_revision integer:=4; old jsonb; live jsonb; q jsonb;
begin
 select id into strict s from public.structured_analysis_sessions where project_id=p and title='PREVIEW31D fixture quality review';
 select id into strict e from public.structured_analysis_entries where session_id=s and kind='MATERIAL' and data->>'type'='SOURCE';
 select id into strict a from public.structured_analysis_entries where session_id=s and kind='MATERIAL' and data->>'type'='ANNOTATION';
 select id,data->'snapshot' into strict d,old from public.structured_analysis_entries where session_id=s and kind='QIC_DIMENSION';
 update public.sources set publisher='Changed synthetic source provenance' where id=v_source;
 live:=public.structured_qic_snapshot_v1(p,s,'SELECTED',array[e,a]);
 assert live is distinct from old and live is not distinct from public.test_qic_legacy_snapshot_v1(p,s,'SELECTED',array[e,a]);
 assert (select data->'snapshot' from public.structured_analysis_entries where id=d)=old;
 assert public.structured_qic_drilldown_v1(p,s,scope_revision,old->>'token','source',null,1)->>'status'='changed';
 assert public.structured_qic_drilldown_v1(p,s,scope_revision+1,live->>'token','source',null,1)->>'status'='changed';
 q:=public.structured_qic_drilldown_v1(p,s,scope_revision,live->>'token','source','STALE',1);
 assert (q->>'total')::int=(live->'stale'->>'source')::int and (q->>'total')::int=1;
 q:=public.structured_qic_drilldown_v1(p,s,scope_revision,live->>'token','lineage','CITES',1);
 assert q->'rows'->0->'detail'->>'reviewState'='CONTEXT_CHANGED';
 update public.sources set archived_at=clock_timestamp() where id=v_source;
 live:=public.structured_qic_snapshot_v1(p,s,'SELECTED',array[e,a]);
 assert live=public.test_qic_legacy_snapshot_v1(p,s,'SELECTED',array[e,a]);
 assert live->'counts'->'source'->>'Unavailable'='1';
 q:=public.structured_qic_drilldown_v1(p,s,scope_revision,live->>'token','source','Unavailable',1);
 assert q->'rows'->0->'detail'->>'archived'='true';
 begin
  perform public.structured_qic_drilldown_v1(p,s,scope_revision,live->>'token','source','A',501);
  raise exception 'Unbounded page accepted';
 exception when invalid_parameter_value then null;end;
end $test$;
reset role;
do $test$ begin
 assert not has_function_privilege('anon','public.structured_qic_drilldown_v1(uuid,uuid,integer,text,text,text,integer)','EXECUTE');
 assert not has_schema_privilege('anon','citem_qic_private','USAGE');
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 begin
  perform public.structured_qic_drilldown_v1('b2000000-0000-4000-8000-000000000001',gen_random_uuid(),4,repeat('a',64),'source',null,1);
  raise exception 'Cross-owner drill-down accepted';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
select 'PREVIEW_31D_POSTGRES_ACCEPTED' as result;
