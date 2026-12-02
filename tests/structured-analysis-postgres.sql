-- Only in the disposable CİTEM database created by the migration runner.
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  source_id uuid:='40000000-0000-4000-8000-000000000001';
  foreign_id uuid:='40000000-0000-4000-8000-000000000002';
  s uuid; e uuid; r integer; replay boolean;
  req uuid:=gen_random_uuid();
  metadata jsonb:=jsonb_build_object('method','SB','title','Investigate authentication activity','question','Was it authorized?',
    'questionId',null,'objective','Compare alternatives','scope','Synthetic fixture','limitations','','status','DRAFT','reviewOn',null);
  command jsonb;
  basis jsonb;
begin
  command:=jsonb_build_object('op','CREATE','data',metadata);
  select session_id,revision into s,r from public.structured_save_v1(p,null,null,req,command);
  assert r=1;
  select replayed into replay from public.structured_save_v1(p,null,null,req,command);
  assert replay;
  begin
    perform public.structured_save_v1(p,null,null,req,jsonb_set(command,'{data,title}','"Different input"'));
    raise exception 'request reuse accepted';
  exception when serialization_failure then null;end;
  command:=jsonb_build_object('op','ENTRY','kind','MATERIAL','data',
    jsonb_build_object('type','SOURCE','recordId',foreign_id,'role','CONTEXT','reason',''));
  begin
    perform public.structured_save_v1(p,s,1,gen_random_uuid(),command);
    raise exception 'cross-project reference accepted';
  exception when insufficient_privilege then null;end;
  command:=jsonb_set(command,'{data,recordId}',to_jsonb(source_id));
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),command);
  select data->'basis' into basis from public.structured_analysis_entries where id=e;
  assert basis->>'type'='SOURCE' and basis->'source'->>'id'=source_id::text;
  begin
    perform public.structured_save_v1(p,s,2,gen_random_uuid(),command);
    raise exception 'duplicate reference accepted';
  exception when unique_violation then null;end;
  begin
    perform public.structured_save_v1(p,s,1,gen_random_uuid(),command);
    raise exception 'stale revision accepted';
  exception when serialization_failure then null;end;
  command:=jsonb_build_object('op','ENTRY','kind','FINDING','data',
    jsonb_build_object('type','OBSERVATION','title','Observed pattern','statement','The fixture supports an observation',
     'rationale','I compared the fixture in context.','limitations','','supporting',jsonb_build_array(e),'contradicting','[]'::jsonb,'objects','[]'::jsonb));
  perform public.structured_save_v1(p,s,2,gen_random_uuid(),command);
  command:=jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',
    jsonb_build_object('type','INFORMATION_GAP','recordId',null,'description','Is the log window complete?',
      'reason','Collection could distinguish alternatives.','originId',null,'gapId',null));
  perform public.structured_save_v1(p,s,3,gen_random_uuid(),command);
  assert exists(select 1 from public.investigation_information_gaps where project_id=p and description='Is the log window complete?');
  command:=jsonb_build_object('op','METADATA','data',metadata||'{"status":"ARCHIVED"}');
  perform public.structured_save_v1(p,s,4,gen_random_uuid(),command);
  begin
    perform public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','entryId',e,'kind','MATERIAL'));
    raise exception 'archived session accepted an entry mutation';
  exception when serialization_failure then null;end;
  perform public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','METADATA','data',metadata||'{"status":"IN_PROGRESS"}'));
  perform public.structured_save_v1(p,s,6,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','entryId',e,'kind','MATERIAL'));
  assert exists(select 1 from public.sources where id=source_id);
  assert (select count(*) from public.structured_analysis_revisions where session_id=s)=7;
  assert not has_table_privilege('authenticated','public.structured_analysis_revisions','UPDATE');
  assert not has_function_privilege('anon','public.structured_save_v1(uuid,uuid,integer,uuid,jsonb)','EXECUTE');
end
$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$
begin
  assert not exists(select 1 from public.structured_analysis_sessions);
  assert not exists(select 1 from public.structured_analysis_entries);
  assert not exists(select 1 from public.structured_analysis_revisions);
  begin
    perform public.structured_save_v1('20000000-0000-4000-8000-000000000001',null,null,gen_random_uuid(),'{}');
    raise exception 'foreign owner accepted';
  exception when insufficient_privilege then null;end;
end
$$;
reset role;
select 'PREVIEW_3A_POSTGRES_ACCEPTED' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  s uuid; e uuid; a uuid; target uuid; conv uuid; req uuid:=gen_random_uuid(); b jsonb; command jsonb; c jsonb;
begin
  select id into s from public.structured_analysis_sessions where project_id=p and method='SB';
  b:=jsonb_build_object('statement','The telemetry belongs to the account in question','category','ASSUMPTION','group','Identity',
    'rationale','Account binding is uncertain','status','UNREVIEWED','evaluation','','order',0,'material','[]'::jsonb,'related','[]'::jsonb);
  select entry_id into e from public.structured_save_v1(p,s,7,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','IDEA','data',b));
  command:=jsonb_build_object('op','ENTRY','kind','CONVERSION','data',jsonb_build_object('originId',e,'targetType','KAC',
    'statement',b->>'statement','title','Identity assumptions','test','Compare login records to the account ID.',
    'rationale','Track the assumption explicitly.','targetSession',null,'targetExpected',null));
  select entry_id into conv from public.structured_save_v1(p,s,8,req,command);
  assert (select replayed from public.structured_save_v1(p,s,8,req,command));
  select data into c from public.structured_analysis_entries where id=conv;
  target:=(c->>'targetSession')::uuid; a:=(c->>'recordId')::uuid;
  assert (select method from public.structured_analysis_sessions where id=target)='KAC';
  assert (select kind from public.structured_analysis_entries where id=a and session_id=target)='ASSUMPTION';
  assert (select data from public.structured_analysis_entries where id=e)=b;
  begin
    perform public.structured_save_v1(p,s,9,gen_random_uuid(),command);
    raise exception 'duplicate conversion accepted';
  exception when unique_violation then null;end;
  assert (select count(*) from public.structured_analysis_sessions where project_id=p and method='KAC')=1,'rollback duplicate target';
  select data-array['hypothesisVersion','sessionRevision'] into c from public.structured_analysis_entries where id=a;
  perform public.structured_save_v1(p,target,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ASSUMPTION','entryId',a,
    'data',c||'{"status":"CHALLENGED","rationale":"A revised data source challenges the account binding."}'));
  assert (select data->>'status' from public.structured_analysis_entries where id=a)='CHALLENGED';
  assert (select change->'entry'->'data'->>'status' from public.structured_analysis_revisions where session_id=target and revision=2)='UNTESTED';
  begin
    perform public.structured_save_v1(p,target,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ASSUMPTION','entryId',a,
    'data',c||jsonb_build_object('supporting',jsonb_build_array(e))));
    raise exception 'foreign session material accepted';
  exception when invalid_parameter_value then null;end;
end
$$;
reset role;
select 'PREVIEW_3B_POSTGRES_ACCEPTED' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  source_id uuid:='40000000-0000-4000-8000-000000000001';
  annotation_id uuid:='b0000000-0000-4000-8000-000000000002';
  s uuid; e uuid; a uuid; d uuid; current_data jsonb; snap jsonb; input jsonb;
begin
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
    '{"op":"CREATE","data":{"method":"QIC","title":"Fixture Quality Review","question":"Are the records sufficient?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',
    jsonb_build_object('type','SOURCE','recordId',source_id,'role','CONTEXT','reason','')));
  select entry_id into a from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',
    jsonb_build_object('type','ANNOTATION','recordId',annotation_id,'role','CONTEXT','reason','')));
  snap:=public.structured_qic_snapshot_v1(p,s,'SELECTED',array[e,a]);
  assert snap->'counts'->'source'->>'Not evaluated'='1','scope deduplicates common source';
  assert snap->'counts'->'annotation'->>'Not evaluated'='55','scope counts all matches across inventory pages';
  assert snap->'counts'->'annotation'->>'3'='1','annotation and source grade remain distinct';
  assert public.structured_qic_snapshot_v1(p,s,'SELECTED',array[a])->'counts'->'annotation'->>'3'='1';
  perform public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_SCOPE','data',
    jsonb_build_object('scope','SELECTED','material',jsonb_build_array(e,a),'definition','Review the fixture for sufficiency.')));
  input:=jsonb_build_object('dimension','INFORMATION_SUFFICIENCY','state','PARTIAL','rationale','The source provides only a partial window.',
    'limitations','Some coverage is missing','reviewOn',null,'material',jsonb_build_array(a));
  select entry_id into d from public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_DIMENSION','data',input));
  select data into current_data from public.structured_analysis_entries where id=d;
  assert current_data->'snapshot'->>'token'=snap->>'token' and current_data->>'state'='PARTIAL';
  begin
    perform public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','QIC_DIMENSION','data',
      input||'{"dimension":"INDEPENDENT_CORROBORATION","state":"ESTABLISHED"}'));
    raise exception 'unsupported independence accepted';
  exception when invalid_parameter_value then null;end;
  update public.sources set publisher='Revised source provenance' where id=source_id;
  assert public.structured_qic_snapshot_v1(p,s,'SELECTED',array[e,a])->>'token'<>snap->>'token';
  assert (select data->'snapshot'->>'token' from public.structured_analysis_entries where id=d)=snap->>'token';
end
$$;
reset role;
select 'PREVIEW_3C_POSTGRES_ACCEPTED' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  source_id uuid:='40000000-0000-4000-8000-000000000001';
  s uuid; e uuid; h uuid; h2 uuid; member uuid; row_id uuid; cell uuid; original_version uuid; event jsonb;
begin
  select hypothesis_id,version_id into h,original_version from public.save_analytic_hypothesis_v1(p,null,'Legitimate VPN activity',
    'The login was caused by approved VPN testing.','Independent user confirmation or device logs could disconfirm it.',
    'OPEN','This is a plausible competing explanation.',null,gen_random_uuid());
  select hypothesis_id into h2 from public.save_analytic_hypothesis_v1(p,null,'Automated unauthorized access',
    'An external actor caused the authentication activity.','Verified ownership of the exact session would refute this explanation.',
    'OPEN','This is another initial working explanation.',null,gen_random_uuid());
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
    '{"op":"CREATE","data":{"method":"ACH","title":"Compare competing hypotheses","question":"Which explanation accounts for the record?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
  select entry_id into member from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_HYPOTHESIS','data',jsonb_build_object('hypothesisId',h,'order',1)));
  perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_HYPOTHESIS','data',jsonb_build_object('hypothesisId',h2,'order',2)));
  select entry_id into e from public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',
    jsonb_build_object('type','SOURCE','recordId',source_id,'role','CONTEXT','reason','')));
  select entry_id into row_id from public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_EVIDENCE','data',
    jsonb_build_object('statement','The report records login failures.','rationale','The source provides one time-bounded observation.',
     'diagnosticity','LOW','diagnosticRationale','Both hypotheses could explain the observation.','material',jsonb_build_array(e),'order',1)));
  event:=jsonb_build_object('op','ENTRY','kind','ACH_CELL','data',jsonb_build_object('evidenceId',row_id,'memberId',member,'state','NEUTRAL',
    'rationale','A login failure alone does not distinguish the alternative.'));
  select entry_id into cell from public.structured_save_v1(p,s,5,gen_random_uuid(),event);
  assert (select data->>'hypothesisVersion' from public.structured_analysis_entries where id=cell)=original_version::text;
  assert (select data->>'state' from public.structured_analysis_entries where id=cell)='NEUTRAL';
  begin
    perform public.structured_save_v1(p,s,6,gen_random_uuid(),jsonb_set(event,'{data,memberId}',to_jsonb(h2)));
    raise exception 'canonical nonmembership bypassed matrix guard';
  exception when insufficient_privilege then null;end;
  perform public.structured_save_v1(p,s,6,gen_random_uuid(),(event||jsonb_build_object('entryId',cell))#-'{data,state}'
    ||jsonb_build_object('data',event->'data'||'{"state":"NOT_ASSESSED","rationale":"Cleared for reevaluation after the comparison."}'));
  assert (select data->>'state' from public.structured_analysis_entries where id=cell)='NOT_ASSESSED';
  assert (select change->'entry'->'data'->>'state' from public.structured_analysis_revisions where session_id=s and revision=6)='NEUTRAL';
  perform public.save_analytic_hypothesis_v1(p,h,'Legitimate VPN activity','The login was connected with approved VPN testing in the revised time frame.',
    'Independent user confirmation or device logs could disconfirm it.','TESTING','A revised scoped hypothesis for the same record.',original_version,gen_random_uuid());
  assert (select review_required from public.structured_ach_dependencies_v1 where id=member);
  begin
    perform public.structured_save_v1(p,s,7,gen_random_uuid(),event||jsonb_build_object('entryId',cell));
    raise exception 'stale hypothesis accepted';
  exception when serialization_failure then null;end;
  update public.sources set publisher='Another provenance change' where id=source_id;
  assert (select review_required from public.structured_ach_dependencies_v1 where id=row_id);
  perform public.structured_save_v1(p,s,7,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','entryId',member,'kind','ACH_HYPOTHESIS'));
  assert exists(select 1 from public.analytic_hypotheses where id=h);
end
$$;
reset role;
select 'PREVIEW_3D_POSTGRES_ACCEPTED' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  s uuid; e uuid; signpost uuid; first_observation uuid; request uuid:=gen_random_uuid(); data jsonb; change jsonb;
begin
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
    '{"op":"CREATE","data":{"method":"ISC","title":"Monitor incident signals","question":"Which developments would change the judgment?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),
    '{"op":"ENTRY","kind":"MATERIAL","data":{"type":"SOURCE","recordId":"40000000-0000-4000-8000-000000000001","role":"CONTEXT","reason":""}}');
  select entry_id into signpost from public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','SIGNPOST','data',
    '{"title":"New authentication event","description":"Watch for further unauthorized events","baseline":"No additional observations","expected":"An additional event","trigger":"Another independently corroborated event","window":"Review weekly","implications":"Revisit competing explanations","alternatives":"An authorized test","reviewOn":"2026-01-01","hypothesisId":null,"assumptionId":null}'::jsonb
      ||jsonb_build_object('monitoring',jsonb_build_array(e))));
  data:='{"observedOn":"2026-12-01","from":null,"through":null,"observed":"No usable telemetry was available.","coverage":"UNKNOWN",
    "coverageNotes":"The only reporting source was incomplete.","state":"UNKNOWN","triggerState":"UNKNOWN",
    "rationale":"Missing telemetry prevents observing the intended event.","implications":"","material":[]}'::jsonb
    ||jsonb_build_object('signpostId',signpost);
  begin
    perform public.structured_save_v1(p,s,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',data||'{"state":"NOT_OBSERVED"}'));
    raise exception 'insufficient coverage recorded as absence';
  exception when invalid_parameter_value then null;end;
  change:=jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',data);
  select entry_id into first_observation from public.structured_save_v1(p,s,3,request,change);
  assert (select replayed from public.structured_save_v1(p,s,3,request,change));
  perform public.structured_save_v1(p,s,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','OBSERVATION','data',
    data||'{"from":"2026-11-25","through":"2026-12-01","coverage":"ADEQUATE","state":"NOT_OBSERVED","triggerState":"NOT_MET",
      "coverageNotes":"Reviewed continuous logs for the complete window.","observed":"The covered logs show no matching event."}'));
  assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='OBSERVATION')=2;
  assert (select e.data->>'state' from public.structured_analysis_entries e where e.id=first_observation)='UNKNOWN';
  begin
    perform public.structured_save_v1(p,s,5,gen_random_uuid(),change||jsonb_build_object('entryId',first_observation));
    raise exception 'observation was rewritten';
  exception when invalid_parameter_value then null;end;
  assert (select overdue from public.structured_signpost_dependencies_v1 where id=signpost);
  perform public.structured_save_v1(p,s,5,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',
    jsonb_build_object('type','COLLECTION_REQUIREMENT','recordId',null,'description','Obtain another week of complete logs.',
      'reason','The analyst needs a follow-up review window.','originId',signpost,'gapId',null)));
  assert exists(select 1 from public.collection_requirements where project_id=p and requirement='Obtain another week of complete logs.');
end
$$;
reset role;
select 'PREVIEW_3E_POSTGRES_ACCEPTED' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  source_id uuid:='40000000-0000-4000-8000-000000000001';
  j uuid; initial uuid; reviewing uuid; reviewed uuid; saved uuid; replay boolean;
  r uuid:=gen_random_uuid(); data jsonb; review_input jsonb; snapshot jsonb;
  linked uuid[]; basis_material uuid; gap uuid;
  annotation public.annotation_credibility_current_v1%rowtype;
begin
  select array_agg(id order by method) into linked from public.structured_analysis_sessions where project_id=p and method in ('ACH','KAC','QIC','ISC');
  select e.id into basis_material from public.structured_analysis_entries e
    join public.structured_analysis_sessions s on s.id=e.session_id and s.project_id=e.project_id
    where e.project_id=p and e.kind='MATERIAL' and not e.archived and s.method='ACH';
  select id into gap from public.investigation_information_gaps where project_id=p and description='Is the log window complete?';
  data:='{"title":"Authorization remains unresolved","statement":"The available evidence does not establish whether the access was authorized.",
      "question":"Was the authentication activity authorized?","questionId":null,"status":"DRAFT","confidence":null,"confidenceRationale":"",
      "limitations":"The audit record lacks the full log coverage.","alternatives":"An approved test is a viable alternative.",
      "implications":"Retain both explanations pending collection.","changeConditions":"Reviewed authorization records could change the judgment.",
      "changeRationale":"This draft combines several analytical techniques.","replacementId":null,
      "hypotheses":[],"contradicting":[],"limiting":[]}'::jsonb
    ||jsonb_build_object('sessions',to_jsonb(linked),'supporting',jsonb_build_array(basis_material),'gaps',jsonb_build_array(gap));
  select judgment_id,version_id into j,initial from public.structured_judgment_receipt_v1(p,null,null,r,data);
  select replayed into replay from public.structured_judgment_receipt_v1(p,null,null,r,data);
  assert replay and (select count(*) from public.structured_judgments where project_id=p)=1;
  select version_id into reviewing from public.structured_judgment_receipt_v1(p,j,initial,gen_random_uuid(),
    data||'{"status":"IN_REVIEW","confidence":"MODERATE","confidenceRationale":"Multiple reviewed analyses support the current limitations."}');
  review_input:=data||'{"status":"REVIEWED","confidence":"MODERATE","confidenceRationale":"Multiple reviewed analyses support the current limitations.",
    "changeRationale":"I reviewed the explicit analytical basis and its limitations."}';
  select version_id into reviewed from public.structured_judgment_receipt_v1(p,j,reviewing,gen_random_uuid(),review_input);
  assert (select count(*) from public.structured_judgment_basis where version_id=reviewed and role='SESSION')=4;
  assert (select status from public.structured_judgment_current_v1 where judgment_id=j)='REVIEWED';
  assert not (select review_required from public.structured_judgment_current_v1 where judgment_id=j);
  select binding into snapshot from public.structured_judgment_basis where version_id=reviewed and role='SUPPORTING';
  select * into annotation from public.annotation_credibility_current_v1
    where project_id=p and annotation_id='b0000000-0000-4000-8000-000000000002';
  perform public.save_annotation_credibility_review_v1(p,annotation.annotation_id,4,
    'The analyst revised the passage credibility after evaluating its coverage.',
    'ADMIRALTY_ANNOTATION_V1',annotation.review_id,annotation.provenance,gen_random_uuid());
  assert (select review_required from public.structured_judgment_current_v1 where judgment_id=j),
    'annotation credibility revision alone did not mark the judgment';
  update public.sources set publisher='Another corroboration context change' where id=source_id;
  assert (select review_required from public.structured_judgment_current_v1 where judgment_id=j);
  assert (select confidence from public.structured_judgment_current_v1 where judgment_id=j)='MODERATE';
  assert (select binding from public.structured_judgment_basis where version_id=reviewed and role='SUPPORTING')=snapshot;
  begin
    perform public.structured_judgment_receipt_v1(p,j,reviewed,gen_random_uuid(),review_input);
    raise exception 'review was rebound silently';
  exception when serialization_failure then null;end;
  select version_id into saved from public.structured_judgment_receipt_v1(p,j,reviewed,gen_random_uuid(),
    review_input||'{"status":"IN_REVIEW","changeRationale":"Reassessing the changed report provenance."}');
  perform public.structured_judgment_receipt_v1(p,j,saved,gen_random_uuid(),review_input);
  assert (select revision from public.structured_judgment_current_v1 where judgment_id=j)=5;
  assert not (select review_required from public.structured_judgment_current_v1 where judgment_id=j);
  assert (select status from public.structured_judgment_revisions where id=reviewed)='REVIEWED';
  assert not has_table_privilege('authenticated','public.structured_judgment_basis','INSERT');
  assert not has_function_privilege('anon','public.structured_judgment_receipt_v1(uuid,uuid,uuid,uuid,jsonb)','EXECUTE');
end
$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $$
begin
  assert not exists(select 1 from public.structured_judgment_current_v1);
  assert not exists(select 1 from public.structured_judgment_basis);
  begin
    perform public.structured_judgment_receipt_v1('20000000-0000-4000-8000-000000000001',null,null,gen_random_uuid(),'{}');
    raise exception 'foreign owner wrote judgment';
  exception when insufficient_privilege then null;end;
end
$$;
reset role;
select 'PREVIEW_3F_POSTGRES_ACCEPTED' as result;
