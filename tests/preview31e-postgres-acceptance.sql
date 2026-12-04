-- Real canonical ACH writer and review guards; disposable full-chain fixture only.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare
 p uuid:='b2000000-0000-4000-8000-000000000001'; v_source uuid:='b3000000-0000-4000-8000-000000000001';
 v_session uuid; v_material uuid; v_member uuid; v_row uuid; v_cell uuid; v_hypothesis uuid; v_version uuid;
 member_ids uuid[]:='{}'; hypothesis_ids uuid[]:='{}'; version_ids uuid[]:='{}'; row_ids uuid[]:='{}'; cell_ids uuid[]:='{}';
 revision_no integer:=1; j integer; k integer; state_value text; payload jsonb; first_cell jsonb;
 states text[]:=array['CONSISTENT','INCONSISTENT','NEUTRAL','NOT_ASSESSED'];
begin
 select session_id into v_session from public.structured_save_v1(p,null,null,gen_random_uuid(),
 '{"op":"CREATE","data":{"method":"ACH","title":"PREVIEW31E canonical ACH test","question":"Which alternatives explain the synthetic observation?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 for j in 1..3 loop
  select hypothesis_id,version_id into v_hypothesis,v_version from public.save_analytic_hypothesis_v1(p,null,'Synthetic competing alternative '||j,
   'Synthetic competing hypothesis proposition for alternative '||j||'.','An independent contradictory observation would disconfirm this explanation.',
   'OPEN','Synthetic analyst rationale for a competing alternative.',null,gen_random_uuid());
  hypothesis_ids:=array_append(hypothesis_ids,v_hypothesis);version_ids:=array_append(version_ids,v_version);
  select entry_id into v_member from public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_HYPOTHESIS','data',jsonb_build_object('hypothesisId',v_hypothesis,'order',j)));
  member_ids:=array_append(member_ids,v_member);revision_no:=revision_no+1;
 end loop;
 select entry_id into v_material from public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',v_source,'role','CONTEXT','reason','')));
 revision_no:=revision_no+1;
 for j in 1..3 loop
  select entry_id into v_row from public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_EVIDENCE','data',jsonb_build_object('statement','Synthetic bounded observation '||j,'rationale','Synthetic observation relevant to alternative comparison.','diagnosticity',case when j=1 then 'HIGH' else 'LOW' end,'diagnosticRationale','Recorded analyst rationale for the diagnosticity of this observation.','material',jsonb_build_array(v_material),'order',j)));
  row_ids:=array_append(row_ids,v_row);revision_no:=revision_no+1;
 end loop;
 for j in 1..3 loop
  for k in 1..3 loop
   if j=3 and k=3 then continue;end if;
   state_value:=states[((j-1)*3+k-1)%4+1];
   payload:=jsonb_build_object('op','ENTRY','kind','ACH_CELL','data',jsonb_build_object('evidenceId',row_ids[j],'memberId',member_ids[k],'state',state_value,'rationale','Synthetic consistency rationale for a recorded intersection.'));
   select entry_id into v_cell from public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),payload);
   cell_ids:=array_append(cell_ids,v_cell);revision_no:=revision_no+1;
  end loop;
 end loop;
 assert (select count(*) from public.structured_analysis_entries where session_id=v_session and kind='ACH_CELL' and not archived)=8;
 assert (select count(distinct data->>'state') from public.structured_analysis_entries where session_id=v_session and kind='ACH_CELL' and not archived)=4;
 assert not exists(select 1 from public.structured_analysis_entries where session_id=v_session and kind='ACH_CELL' and data->>'evidenceId'=row_ids[3]::text and data->>'memberId'=member_ids[3]::text);
 select data into first_cell from public.structured_analysis_entries where id=cell_ids[1];
 assert first_cell->>'hypothesisVersion'=version_ids[1]::text;
 assert first_cell->>'state'='CONSISTENT';
 begin
  perform public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_CELL','entryId',cell_ids[1],'data',jsonb_build_object('evidenceId',row_ids[1],'memberId',member_ids[1],'state','NEUTRAL','rationale','short')));
  raise exception 'Invalid rationale accepted';
 exception when invalid_parameter_value then null;end;
 perform public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_CELL','entryId',cell_ids[1],'data',jsonb_build_object('evidenceId',row_ids[1],'memberId',member_ids[1],'state','NEUTRAL','rationale','Synthetic updated rationale after reviewing the observation.')));
 revision_no:=revision_no+1;
 assert (select data->>'state' from public.structured_analysis_entries where id=cell_ids[1])='NEUTRAL';
 assert exists(select 1 from public.structured_analysis_revisions where session_id=v_session and change->'entry'->'data'=first_cell);
 perform public.save_analytic_hypothesis_v1(p,hypothesis_ids[1],'Synthetic revised competing alternative','Revised proposition for the same synthetic alternative.','An independent contradictory observation would disconfirm the revised explanation.','TESTING','Synthetic revised hypothesis changes the proposition.',version_ids[1],gen_random_uuid());
 assert (select review_required from public.structured_ach_dependencies_v1 where id=member_ids[1]);
 assert not (select review_required from public.structured_ach_dependencies_v1 where id=member_ids[2]);
 assert (select data->>'hypothesisVersion' from public.structured_analysis_entries where id=cell_ids[1])=version_ids[1]::text;
 assert exists(select 1 from public.analytic_hypothesis_versions where project_id=p and id=version_ids[1]);
 begin
  perform public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_CELL','entryId',cell_ids[1],'data',jsonb_build_object('evidenceId',row_ids[1],'memberId',member_ids[1],'state','INCONSISTENT','rationale','Synthetic attempted write against an obsolete membership.')));
  raise exception 'Stale hypothesis accepted';
 exception when serialization_failure then null;end;
 -- Revising a row must not rewrite earlier cell evidence revision.
 perform public.structured_save_v1(p,v_session,revision_no,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','ACH_EVIDENCE','entryId',row_ids[1],'data',jsonb_build_object('statement','Revised synthetic bounded observation','rationale','Synthetic revision of observation rationale.','diagnosticity','MEDIUM','diagnosticRationale','Synthetic change to assigned diagnosticity after review.','material',jsonb_build_array(v_material),'order',1)));
 assert (select data->>'evidenceRevision' from public.structured_analysis_entries where id=cell_ids[1])=first_cell->>'evidenceRevision';
 assert (select data->>'state' from public.structured_analysis_entries where id=cell_ids[1])='NEUTRAL';
 assert (select revision from public.structured_analysis_entries where id=row_ids[1])>(first_cell->>'evidenceRevision')::int;
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 assert not exists(select 1 from public.analytic_hypothesis_versions where project_id='b2000000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.structured_ach_dependencies_v1 where project_id='b2000000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.structured_analysis_entries where project_id='b2000000-0000-4000-8000-000000000001' and kind='ACH_CELL');
end $test$;
reset role;
select 'PREVIEW_31E_POSTGRES_ACCEPTED' as result;
