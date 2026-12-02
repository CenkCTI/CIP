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
