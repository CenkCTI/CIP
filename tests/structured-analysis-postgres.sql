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
