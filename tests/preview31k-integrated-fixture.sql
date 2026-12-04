-- Only called by the isolated disposable PostgreSQL test runner.
-- One named Investigation, all five techniques, one judgment, real canonical writes.
insert into public.projects(id,owner_id,name,research_type,priority) values
 ('b2000000-0000-4000-8000-000000000041','b1000000-0000-4000-8000-000000000001','Suspicious Authentication Activity','CTI','MEDIUM');
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('b3000000-0000-4000-8000-000000000041','b2000000-0000-4000-8000-000000000041','Synthetic Windows authentication report','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001');
insert into public.source_assets(id,project_id,source_id,asset_role,state,original_filename,mime_type,size_bytes,sha256,storage_path,created_by,ready_at) values
 ('b4000000-0000-4000-8000-000000000041','b2000000-0000-4000-8000-000000000041','b3000000-0000-4000-8000-000000000041','ORIGINAL','READY','synthetic-auth.pdf','application/pdf',100,repeat('c',64),'fixture/preview31k/auth.pdf','b1000000-0000-4000-8000-000000000001',now());
insert into public.source_annotations(id,project_id,source_id,asset_id,annotation_type,page_number,rects,selected_text,geometry_version,anchor_kind,created_by) values
 ('b5000000-0000-4000-8000-000000000041','b2000000-0000-4000-8000-000000000041','b3000000-0000-4000-8000-000000000041','b4000000-0000-4000-8000-000000000041','HIGHLIGHT',1,'[]','147 failed logons for svc_backup on SRV-FILE-01; 203.0.113.42 ownership unknown.',2,'TEXT','b1000000-0000-4000-8000-000000000001'),
 ('b5000000-0000-4000-8000-000000000042','b2000000-0000-4000-8000-000000000041','b3000000-0000-4000-8000-000000000041','b4000000-0000-4000-8000-000000000041','HIGHLIGHT',2,'[]','One successful authentication; post-authentication activity unknown.',2,'TEXT','b1000000-0000-4000-8000-000000000001');
insert into public.source_annotation_fragments(project_id,source_id,asset_id,annotation_id,page_number,anchor_kind,quads,selected_text,page_width,page_height,created_by)
 select project_id,source_id,asset_id,id,page_number,'TEXT','[[0,0,1,1]]',selected_text,100,100,created_by from public.source_annotations where project_id='b2000000-0000-4000-8000-000000000041';
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000041'; src uuid:='b3000000-0000-4000-8000-000000000041'; ann uuid:='b5000000-0000-4000-8000-000000000041'; ann2 uuid:='b5000000-0000-4000-8000-000000000042';
 q uuid; ev uuid; claim uuid; assertion1 uuid; assertion2 uuid; ctx jsonb; prov text;
 sb uuid; kac uuid; qic uuid; ach uuid; isc uuid; j uuid; version uuid; mid uuid; m2 uuid; m3 uuid; ass uuid; idea uuid; conv uuid; r integer; n integer; x integer; y integer; method text; s uuid; meta jsonb; d jsonb; cell uuid; sp uuid; req uuid; states text[]:=array['CONSISTENT','INCONSISTENT','NEUTRAL','NOT_ASSESSED']; h uuid; hs uuid[]:='{}'; members uuid[]:='{}'; observations uuid[]:='{}'; label text;
begin
 insert into public.investigation_questions(project_id,question,created_by) values(p,'What explains the synthetic failed and successful authentication sequence?',auth.uid()) returning id into q;
 insert into public.evidence(project_id,collected_by,title,type,description,source_url) values(p,auth.uid(),'One successful authentication','ARTICLE','Synthetic evidence reference; no actual compromise established.','https://example.invalid/synthetic-auth') returning id into ev;
 perform public.save_source_reliability_review_v1(p,src,'B','Synthetic analyst review of fictional reporting.','ADMIRALTY_SOURCE_V1',null,gen_random_uuid());
 select provenance into prov from public.annotation_credibility_current_v1 where project_id=p and annotation_id=ann;
 perform public.save_annotation_credibility_review_v1(p,ann,3,'Synthetic possible information with incomplete context.','ADMIRALTY_ANNOTATION_V1',null,prov,gen_random_uuid());
 select source_claim_id,assertion_id into claim,assertion1 from public.create_source_claim_from_annotation(p,ann,'Synthetic authentication sequence','OTHER','ASSERTS',null,'ANALYST_MAPPED');
 assertion2:=public.link_source_claim_from_annotation(p,ann2,claim,'ASSERTS',null,'ANALYST_MAPPED');
 select jsonb_build_object('fromAssertionUpdatedAt',a.updated_at,'toAssertionUpdatedAt',b.updated_at,'claimUpdatedAt',cc.updated_at,'fromAnnotationUpdatedAt',fa.updated_at,'toAnnotationUpdatedAt',ta.updated_at,'fromSourceUpdatedAt',fs.updated_at,'toSourceUpdatedAt',ts.updated_at)
 into ctx from public.source_claim_assertions a join public.source_claim_assertions b on b.id=assertion2 join public.source_claims cc on cc.id=a.source_claim_id join public.source_annotations fa on fa.id=a.source_annotation_id join public.source_annotations ta on ta.id=b.source_annotation_id join public.sources fs on fs.id=fa.source_id join public.sources ts on ts.id=ta.source_id where a.id=assertion1;
 perform public.save_assertion_lineage_review_v1(p,assertion1,assertion2,'CITES','Same fictional report; this is not independent corroboration.',null,gen_random_uuid(),ctx);
 foreach method in array array['SB','KAC','QIC','ACH','ISC'] loop
  meta:=jsonb_build_object('method',method,'title','Synthetic Authentication · '||method,'question','What explains this synthetic authentication sequence?','questionId',q,'objective','Document analyst reasoning.','scope','147 failures and one success; svc_backup on SRV-FILE-01.','limitations','Ownership and post-login activity unknown. No compromise established.','status','DRAFT','reviewOn',null);
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
  select entry_id into mid from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',src,'role','CONTEXT','reason','Synthetic event report.')));
  select entry_id into m2 from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','EVIDENCE','recordId',ev,'role','SUPPORTING','reason','Synthetic successful authentication.')));
  select entry_id into m3 from public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','ANNOTATION','recordId',ann,'role','CONTRADICTING','reason','Synthetic incomplete context.')));
  r:=4;
  if method='SB' then
   sb:=s;
   for n in 1..5 loop
    label:=(array['Credential guessing','Misconfigured backup job','Credential rotation','Source ownership unknown','Collect endpoint telemetry'])[n];
    d:=jsonb_build_object('statement',label,'category',case when n<=3 then 'ALTERNATIVE_EXPLANATION' when n=4 then 'UNKNOWN' else 'COLLECTION_IDEA' end,'group',case when n<=3 then 'Explanations' else 'Collection' end,'rationale','Synthetic analyst rationale.','status','RETAINED','evaluation','Keep as a working alternative or collection need.','order',n,'material',jsonb_build_array(mid,m2),'related','[]'::jsonb);
    select entry_id into idea from public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','IDEA','data',d));
    r:=r+1;req:=gen_random_uuid();
    d:=jsonb_build_object('op','ENTRY','kind','CONVERSION','data',jsonb_build_object('originId',idea,'targetType',case when n<=3 then 'HYPOTHESIS' when n=4 then 'INFORMATION_GAP' else 'COLLECTION_REQUIREMENT' end,'statement',label||' requires additional corroboration.','title',label,'test','Obtain independent authorization and telemetry records.','rationale','Recorded analyst conversion rationale.','targetSession',null,'targetExpected',null));
    select entry_id into conv from public.structured_save_v1(p,s,r,req,d);
    assert (select replayed from public.structured_save_v1(p,s,r,req,d));
    if n<=3 then select (data->>'recordId')::uuid into h from public.structured_analysis_entries where id=conv;hs:=array_append(hs,h);end if;
    r:=r+1;
   end loop;
   assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='CONVERSION')=5;
  elsif method='KAC' then
   kac:=s;
   d:=jsonb_build_object('statement','The recorded network address identifies the originating device.','rationale','Ownership is necessary for device attribution.','necessity','ESSENTIAL','criticality','CRITICAL','status','UNTESTED','supporting',jsonb_build_array(mid),'contradicting',jsonb_build_array(m3),'invalidating','Shared network address','impact','Attribution remains uncertain','plan','Collect DHCP and NAT records','reviewOn',null,'hypothesisId',hs[1],'relatedSessionId',sb);
   select entry_id into ass from public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ASSUMPTION','data',d));
  elsif method='QIC' then
   qic:=s;
   perform public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_SCOPE','data',jsonb_build_object('scope','SELECTED','material',jsonb_build_array(mid,m3),'definition','Review fictional source and annotation.')));
   r:=r+1;
   ctx:=public.structured_qic_snapshot_v1(p,s,'SELECTED',array[mid,m3]);
   assert ctx->>'eligibleIndependent'='0';
   assert public.structured_qic_drilldown_v1(p,s,r,ctx->>'token','lineage','CITES',1)->>'status'='ready';
   perform public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_DIMENSION','data',jsonb_build_object('dimension','INFORMATION_SUFFICIENCY','state','PARTIAL','rationale','The source provides only a partial window.','limitations','Coverage is missing.','reviewOn',null,'material',jsonb_build_array(m3))));
  elsif method='ACH' then
   ach:=s;
   for n in 1..3 loop
    select entry_id into h from public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_HYPOTHESIS','data',jsonb_build_object('hypothesisId',hs[n],'order',n)));
    members:=array_append(members,h);r:=r+1;
   end loop;
   for n in 1..2 loop
    select entry_id into h from public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_EVIDENCE','data',jsonb_build_object('statement',case n when 1 then '147 failed authentication attempts' else 'One successful authentication' end,'rationale','Compare the recorded observation with each alternative.','diagnosticity',case n when 1 then 'HIGH' else 'LOW' end,'diagnosticRationale','Recorded synthetic diagnosticity rationale.','material',jsonb_build_array(mid,m2),'order',n)));
    observations:=array_append(observations,h);r:=r+1;
   end loop;
   for x in 1..2 loop for y in 1..3 loop
    if x=2 and y=3 then continue;end if;
    select entry_id into cell from public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_CELL','data',jsonb_build_object('evidenceId',observations[x],'memberId',members[y],'state',states[((x-1)*3+y-1)%4+1],'rationale','Recorded synthetic consistency rationale.')));
    r:=r+1;
   end loop;end loop;
   perform public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_ASSUMPTION','data',jsonb_build_object('assumptionId',ass,'rationale','Source identity limits the competing hypothesis comparison.')));
  else
   isc:=s;
   d:='{"title":"Repeated authentication activity","description":"Monitor fictional authentication events.","baseline":"Initial report only","expected":"Additional report","trigger":"Another independently corroborated event.","window":"Weekly review","implications":"Revisit alternatives","alternatives":"Incomplete monitoring","reviewOn":null,"hypothesisId":null,"assumptionId":null}'::jsonb||jsonb_build_object('monitoring',jsonb_build_array(mid),'assumptionId',ass);
   select entry_id into sp from public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','SIGNPOST','data',d));r:=r+1;
   d:='{"observedOn":"2026-12-01","from":null,"through":null,"observed":"Synthetic report without complete coverage.","coverage":"UNKNOWN","coverageNotes":"No complete monitoring record is available.","state":"UNKNOWN","triggerState":"UNKNOWN","rationale":"Insufficient coverage for a negative conclusion.","implications":"","material":[]}'::jsonb||jsonb_build_object('signpostId',sp);
   perform public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d));r:=r+1;
   perform public.structured_save_v1(p,s,r,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',d||'{"from":"2026-11-25","through":"2026-12-01","coverage":"ADEQUATE","state":"NOT_OBSERVED","triggerState":"NOT_MET"}'));
  end if;
 end loop;
 d:='{"title":"Synthetic assessment of authentication sequence","statement":"The available evidence does not establish whether the activity was authorized.","question":"Was the synthetic activity authorized?","status":"DRAFT","confidence":null,"confidenceRationale":"","limitations":"Post-login activity and ownership unknown.","alternatives":"An approved task remains plausible.","implications":"Collect authorization records.","changeConditions":"Independent records could change the assessment.","changeRationale":"Initial synthetic judgment.","replacementId":null,"gaps":[]}'::jsonb||jsonb_build_object('questionId',q,'sessions',jsonb_build_array(sb,kac,qic,ach,isc),'hypotheses',to_jsonb(hs),'supporting',jsonb_build_array(m2),'contradicting',jsonb_build_array(m3),'limiting',jsonb_build_array(ass));
 select judgment_id,version_id into j,version from public.structured_judgment_receipt_v1(p,null,null,gen_random_uuid(),d);
 assert (select count(*) from public.structured_analysis_sessions where project_id=p)=5;
 assert (select count(*) from public.structured_judgment_sessions_v1 where project_id=p and judgment_id=j)=5;
 assert (select count(distinct data->>'state') from public.structured_analysis_entries where project_id=p and kind='ACH_CELL')=4;
end $test$;
reset role;
select 'PREVIEW_31K_INTEGRATED_FIXTURE_READY' as result;
