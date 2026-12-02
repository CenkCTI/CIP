-- Runs after PREVIEW-4B/4C acceptance in the same disposable database.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare
 p uuid:='b2000000-0000-4000-8000-000000000001';t uuid:='b6000000-0000-4000-8000-000000000002';
 a uuid:='b5000000-0000-4000-8000-000000000002';other uuid:='b5000000-0000-4000-8000-000000000099';
 first record; replay record; observed record;
begin
 if exists(select 1 from public.technique_behavior_assessment_current_v1 where project_id=p and mitre_technique_id='b6000000-0000-4000-8000-000000000001')
   then raise exception 'NOT_ASSESSED must be derived from absence';end if;
 select * into first from public.save_technique_behavior_assessment_v1(p,t,null,null,
  'd1000000-0000-4000-8000-000000000001','SUSPECTED','Investigation activity window',null,null,
  'Available reporting suggests possible use but does not establish observation.',array[a]::uuid[],'{}'::uuid[],
  'Telemetry coverage remains incomplete.','','Normal administration remains plausible.');
 select * into replay from public.save_technique_behavior_assessment_v1(p,t,null,null,
  'd1000000-0000-4000-8000-000000000001','SUSPECTED','Investigation activity window',null,null,
  'Available reporting suggests possible use but does not establish observation.',array[a]::uuid[],'{}'::uuid[],
  'Telemetry coverage remains incomplete.','','Normal administration remains plausible.');
 if first.assessment_id<>replay.assessment_id or first.review_id<>replay.review_id or not replay.replayed
   then raise exception 'idempotent replay failed';end if;
 select * into observed from public.save_technique_behavior_assessment_v1(p,t,first.assessment_id,first.review_id,
  'd1000000-0000-4000-8000-000000000002','ASSESSED_OBSERVED','Bounded Investigation activity','2026-01-01','2026-01-31',
  'The explicitly referenced report supports this scoped analyst conclusion.',array[a]::uuid[],'{}'::uuid[],
  'One source is available and independent confirmation is not established.','January source review window.','Authorized use remains an alternative.');
 if observed.revision<>2 or (select count(*) from public.technique_behavior_assessment_reviews where assessment_id=first.assessment_id)<>2
   then raise exception 'revision history not preserved';end if;
 if not exists(select 1 from public.technique_behavior_assessment_current_v1 where assessment_id=first.assessment_id
   and assessment_status='ASSESSED_OBSERVED' and revision=2 and not review_required) then raise exception 'wrong current assessment';end if;
 begin
  perform public.save_technique_behavior_assessment_v1(p,t,first.assessment_id,first.review_id,
   'd1000000-0000-4000-8000-000000000003','INCONCLUSIVE','Investigation activity window',null,null,
   'The material no longer supports a clear scoped conclusion.','{}'::uuid[],'{}'::uuid[],'','','');
  raise exception 'stale revision write accepted';exception when serialization_failure then null;end;
 begin
  perform public.save_technique_behavior_assessment_v1(p,t,first.assessment_id,observed.review_id,
   'd1000000-0000-4000-8000-000000000004','ASSESSED_NOT_OBSERVED','Universal absence',null,null,
   'No activity was found without a bounded monitoring basis.','{}'::uuid[],'{}'::uuid[],'','','');
  raise exception 'unsupported absence accepted';exception when invalid_parameter_value then null;end;
 begin
  perform public.save_technique_behavior_assessment_v1(p,t,first.assessment_id,observed.review_id,
   'd1000000-0000-4000-8000-000000000005','INCONCLUSIVE','Private cross-project input',null,null,
   'Cross-project material must never be accepted.',array[other]::uuid[],'{}'::uuid[],'','','');
  raise exception 'cross-project reference accepted';exception when insufficient_privilege then null;end;
 begin update public.technique_behavior_assessment_reviews set assessment_rationale='rewritten' where id=first.review_id;
  raise exception 'direct history write accepted';exception when insufficient_privilege then null;end;
 update public.source_annotations set selected_text='Synthetic passage 2 changed.' where project_id=p and id=a;
 if not exists(select 1 from public.technique_behavior_assessment_current_v1 where assessment_id=first.assessment_id and review_required)
   then raise exception 'relevant material change did not mark review required';end if;
end $test$;
reset role;
do $test$ begin
 begin update public.technique_behavior_assessment_reviews set assessment_rationale='rewritten'
   where project_id='b2000000-0000-4000-8000-000000000001';
  raise exception 'immutable history changed';exception when check_violation then null;end;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 if exists(select 1 from public.technique_behavior_assessment_reviews where project_id='b2000000-0000-4000-8000-000000000001')
   then raise exception 'cross-owner assessment disclosure';end if;
 begin perform public.save_technique_behavior_assessment_v1('b2000000-0000-4000-8000-000000000001','b6000000-0000-4000-8000-000000000002',null,null,
  gen_random_uuid(),'INCONCLUSIVE','Investigation scope',null,null,'Available material does not support a conclusion.','{}','{}','','','');
  raise exception 'cross-owner assessment write';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role anon;
do $test$ begin
 begin perform 1 from public.technique_behavior_assessment_reviews;raise exception 'anonymous assessment read';exception when insufficient_privilege then null;end;
 begin perform public.save_technique_behavior_assessment_v1(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
  raise exception 'anonymous assessment RPC';exception when insufficient_privilege then null;end;
end $test$;
reset role;
