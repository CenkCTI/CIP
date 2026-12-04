-- Runs after PREVIEW-4D has created two immutable assessment revisions.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001';t uuid:='b6000000-0000-4000-8000-000000000002';
 a uuid:='b5000000-0000-4000-8000-000000000002';assessment uuid; current_review uuid;
 technique_material jsonb;assessment_material jsonb;created record;linked record;revised record;entry_data jsonb;
begin
 select assessment_id,id into assessment,current_review from public.technique_behavior_assessment_current_v1
  where project_id=p and mitre_technique_id=t;
 technique_material:=public.structured_material_v1(p,'MITRE',t);
 if technique_material->'attack'->>'mappingCount'<>'1' or technique_material->'attack'->'mappings'->0->>'context'<>'HYPOTHETICAL'
   then raise exception 'MITRE material missing explicit mapping context';end if;
 assessment_material:=public.structured_material_v1(p,'BEHAVIOR_ASSESSMENT',assessment);
 if assessment_material->>'version'<>current_review::text or assessment_material->'attack'->>'assessmentRevision'<>'2'
   then raise exception 'assessment material did not pin current immutable revision';end if;
 select * into created from public.structured_save_v1(p,null,null,'e1000000-0000-4000-8000-000000000001',
  jsonb_build_object('op','CREATE','data',jsonb_build_object('method','ACH','title','Behavior dependency test',
   'question','Was the selected behavior used in the bounded Investigation scope?','questionId',null,'objective','Test explicit behavior dependencies.',
   'scope','Synthetic acceptance scope.','status','DRAFT','limitations','Synthetic fixture only.','reviewOn',null)));
 select * into linked from public.structured_save_v1(p,created.session_id,created.revision,'e1000000-0000-4000-8000-000000000002',
  jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','BEHAVIOR_ASSESSMENT','recordId',assessment,
   'role','SUPPORTING','reason','Explicitly use this assessment revision as analytical interpretation.')));
 select data into entry_data from public.structured_analysis_entries where id=linked.entry_id;
 if entry_data->'basis'->>'version'<>current_review::text then raise exception 'session did not preserve assessment revision';end if;
 select * into revised from public.save_technique_behavior_assessment_v1(p,t,assessment,current_review,
  'e1000000-0000-4000-8000-000000000003','INCONCLUSIVE','Revised Investigation activity window',null,null,
  'Changed source wording requires a new inconclusive analyst assessment.',array[a]::uuid[],'{}'::uuid[],
  'The available material remains limited.','','Authorized activity remains plausible.');
 if revised.revision<>3 then raise exception 'assessment revision not advanced';end if;
 if not exists(select 1 from public.structured_analysis_directory_v1 where project_id=p and id=created.session_id and review_required)
   then raise exception 'explicit assessment dependency change did not require session review';end if;
 if (select data->'basis'->'attack'->>'assessmentRevision' from public.structured_analysis_entries where id=linked.entry_id)<>'2'
   then raise exception 'historical analytical basis was rewritten';end if;
 if public.structured_material_v1(p,'BEHAVIOR_ASSESSMENT','e2000000-0000-4000-8000-000000000099') is not null
   then raise exception 'unknown assessment resolved';end if;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 begin perform public.structured_material_v1('b2000000-0000-4000-8000-000000000001','BEHAVIOR_ASSESSMENT',
   'e2000000-0000-4000-8000-000000000099');raise exception 'cross-owner assessment material disclosure';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
