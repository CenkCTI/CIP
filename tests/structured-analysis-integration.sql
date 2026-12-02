-- Disposable integration and bounded-size checks. Tested after the slice fixtures.
\timing on
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000001';
  s uuid; ach uuid; material uuid; h uuid; row uuid; member uuid;
  members uuid[]:='{}'; revisions integer:=1; command jsonb; started timestamptz;
  session_data jsonb:='{"method":"SB","title":"Bounded brainstorm fixture","question":"Which alternatives should be reviewed?",
    "questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
begin
  started:=clock_timestamp();
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',session_data));
  for n in 1..300 loop
    command:=jsonb_build_object('op','ENTRY','kind','IDEA','data',
      jsonb_build_object('statement','Idea '||n,'category','OTHER','group','Batch',
        'rationale','','status','UNREVIEWED','evaluation','','order',n,'material','[]'::jsonb,'related','[]'::jsonb));
    perform public.structured_save_v1(p,s,n,gen_random_uuid(),command);
  end loop;
  assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='IDEA')=300;
  begin
    perform public.structured_save_v1(p,s,301,gen_random_uuid(),command);
    raise exception 'idea bound not enforced';
  exception when invalid_parameter_value then null;end;
  raise notice '300 brainstorm saves plus cap enforcement %',clock_timestamp()-started;
  started:=clock_timestamp();
  select session_id into ach from public.structured_save_v1(p,null,null,gen_random_uuid(),
    jsonb_build_object('op','CREATE','data',session_data||'{"method":"ACH","title":"Bounded matrix fixture"}'));
  select entry_id into material from public.structured_save_v1(p,ach,revisions,gen_random_uuid(),
    '{"op":"ENTRY","kind":"MATERIAL","data":{"type":"SOURCE","recordId":"40000000-0000-4000-8000-000000000001","role":"CONTEXT","reason":""}}');
  revisions:=revisions+1;
  for n in 1..8 loop
    select hypothesis_id into h from public.save_analytic_hypothesis_v1(p,null,'Bounded hypothesis '||n,
      'Competing explanation for the synthetic authentication event number '||n,
      'Independently confirmed device context would refute this specific explanation.',
      'OPEN','A synthetic hypothesis authored for a bounded-size test.',null,gen_random_uuid());
    select entry_id into member from public.structured_save_v1(p,ach,revisions,gen_random_uuid(),
      jsonb_build_object('op','ENTRY','kind','ACH_HYPOTHESIS','data',jsonb_build_object('hypothesisId',h,'order',n)));
    members:=array_append(members,member);
    revisions:=revisions+1;
  end loop;
  for n in 1..40 loop
    select entry_id into row from public.structured_save_v1(p,ach,revisions,gen_random_uuid(),
      jsonb_build_object('op','ENTRY','kind','ACH_EVIDENCE','data',jsonb_build_object('statement','Synthetic observation '||n,
        'rationale','Each observation is associated with a single bounded source reference.',
        'diagnosticity','LOW','diagnosticRationale','The source provides no discriminating observation.',
        'material',jsonb_build_array(material),'order',n)));
    revisions:=revisions+1;
    foreach member in array members loop
      perform public.structured_save_v1(p,ach,revisions,gen_random_uuid(),
        jsonb_build_object('op','ENTRY','kind','ACH_CELL','data',jsonb_build_object('evidenceId',row,'memberId',member,'state','NEUTRAL',
          'rationale','This bounded-size fixture is neutral toward this explanation.')));
      revisions:=revisions+1;
    end loop;
  end loop;
  assert (select count(*) from public.structured_analysis_entries where session_id=ach and kind='ACH_CELL')=320;
  assert (select count(*) from public.structured_analysis_entries where session_id=ach and kind='ACH_EVIDENCE')=40;
  raise notice '8 hypothesis, 40 evidence, 320 matrix saves %',clock_timestamp()-started;
end
$$;
reset role;

-- Exercise an actual row-lock race between two authorized session editors.
create function public.test_structured_save_race(request uuid) returns text
language plpgsql as $$
declare p uuid:='20000000-0000-4000-8000-000000000001'; s uuid;
begin
  select id into s from public.structured_analysis_sessions where project_id=p and title='Bounded brainstorm fixture';
  perform public.structured_save_v1(p,s,301,request,'{"op":"METADATA","data":{"method":"SB","title":"Concurrent brainstorm fixture",
    "question":"Which alternatives should be reviewed?","questionId":null,"objective":"","scope":"","limitations":"","status":"IN_PROGRESS","reviewOn":null}}');
  return '00000';
exception when serialization_failure then return sqlstate;
end
$$;
do $$
declare second_state text; waiting boolean:=false;
begin
  perform dblink_connect('preview_first','dbname='||current_database());
  perform dblink_connect('preview_second','dbname='||current_database()||' application_name=citem_preview3_concurrent');
  perform dblink_exec('preview_first','set role authenticated');
  perform dblink_exec('preview_second','set role authenticated');
  perform dblink_exec('preview_first',$q$set request.jwt.claim.sub='10000000-0000-4000-8000-000000000001'$q$);
  perform dblink_exec('preview_second',$q$set request.jwt.claim.sub='10000000-0000-4000-8000-000000000001'$q$);
  perform dblink_exec('preview_first','begin');
  assert (select result from dblink('preview_first',
    $q$select public.test_structured_save_race('d0000000-0000-4000-8000-000000000091')$q$) t(result text))='00000';
  perform dblink_send_query('preview_second',$q$select public.test_structured_save_race('d0000000-0000-4000-8000-000000000092')$q$);
  for attempts in 1..50 loop
    perform pg_stat_clear_snapshot();
    select exists(select 1 from pg_stat_activity where application_name='citem_preview3_concurrent' and wait_event_type='Lock') into waiting;
    exit when waiting;
    perform pg_sleep(0.02);
  end loop;
  perform dblink_exec('preview_first','commit');
  select result into second_state from dblink_get_result('preview_second') t(result text);
  perform dblink_disconnect('preview_first');
  perform dblink_disconnect('preview_second');
  assert waiting and second_state='40001';
end
$$;
drop function public.test_structured_save_race(uuid);

-- Verify newer history survives the normal privacy lifecycle on a project
-- without the pre-existing Fusion activity-audit deletion issue.
insert into public.projects(id,owner_id,name,research_type,priority) values
 ('20000000-0000-4000-8000-000000000091','10000000-0000-4000-8000-000000000001','Privacy fixture','CTI','LOW');
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $$
declare
  p uuid:='20000000-0000-4000-8000-000000000091';
  s uuid; j uuid; v uuid; h uuid; hv uuid; data jsonb;
begin
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
    '{"op":"CREATE","data":{"method":"SB","title":"Privacy session","question":"Which observations are available?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
  data:='{"title":"Privacy judgment","statement":"","question":"Which observations are available?","questionId":null,
    "status":"DRAFT","confidence":null,"confidenceRationale":"","limitations":"","alternatives":"","implications":"",
    "changeConditions":"","changeRationale":"Create a disposable test judgment.","replacementId":null,
    "hypotheses":[],"gaps":[],"supporting":[],"contradicting":[],"limiting":[]}'::jsonb||jsonb_build_object('sessions',jsonb_build_array(s));
  select judgment_id,version_id into j,v from public.structured_judgment_receipt_v1(p,null,null,gen_random_uuid(),data);
  perform public.structured_judgment_receipt_v1(p,j,v,gen_random_uuid(),data||'{"title":"Revised privacy fixture"}');
  assert (select count(*) from public.structured_judgment_sessions_v1 where session_id=s)=1;
  select hypothesis_id,version_id into h,hv from public.save_analytic_hypothesis_v1(p,null,'Disposable hypothesis',
    'The fixture exists for an authorized privacy check.','The absence of this fixture would refute the claim.',
    'OPEN','This is a disposable canonical hypothesis.',null,gen_random_uuid());
  perform public.save_analytic_hypothesis_v1(p,h,'Disposable hypothesis revised',
    'The fixture exists for an authorized privacy check.','The absence of this fixture would refute the claim.',
    'TESTING','Recording another revision before deletion.',hv,gen_random_uuid());
  delete from public.projects where id=p;
  assert not exists(select 1 from public.structured_judgment_revisions where project_id=p);
  assert not exists(select 1 from public.structured_judgment_basis where project_id=p);
  assert not exists(select 1 from public.structured_analysis_revisions where project_id=p);
  assert not exists(select 1 from public.analytic_hypothesis_versions where project_id=p);
end
$$;
reset role;
do $$
begin
  assert not exists(select 1 from public.structured_judgments where project_id='20000000-0000-4000-8000-000000000091');
  begin
    update public.structured_analysis_revisions set change='{}' where project_id='20000000-0000-4000-8000-000000000001';
    raise exception 'privileged mutable analysis history accepted';
  exception when check_violation then null;end;
  begin
    delete from public.projects where id='20000000-0000-4000-8000-000000000001';
    raise exception 'expected pre-existing Fusion audit constraint did not occur';
  exception when foreign_key_violation then
    if position('fusion_activity_events' in sqlerrm)=0 then raise;end if;
  end;
end
$$;
select 'PREVIEW_3_INTEGRATION_POSTGRES_ACCEPTED' as result;
