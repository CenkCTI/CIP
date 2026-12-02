set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare
 p uuid:='b2000000-0000-4000-8000-000000000001';
 s uuid:='b3000000-0000-4000-8000-000000000001';
 a uuid:='b5000000-0000-4000-8000-000000000001';
 b uuid:='b5000000-0000-4000-8000-000000000002';
 legacy uuid:='b5000000-0000-4000-8000-000000000004';
 other uuid:='b5000000-0000-4000-8000-000000000099';
 x jsonb; y jsonb;
 rationale text:='The report mentions this reference without establishing actual use.';
begin
 if (select count(*) from public.attack_catalog_mapping_reference where release_version='20.1')<>867 then raise exception 'wrong catalog size'; end if;
 if (select count(*) from public.processing_queue_v1 where project_id=p and eligible and processing_state='UNPROCESSED')<>29 then raise exception 'queue eligibility/count'; end if;
 if (select count(*) from public.processing_queue_v1 where project_id=p and not eligible)<>1 then raise exception 'legacy eligibility'; end if;
 if exists(select 1 from public.processing_queue_v1 where annotation_id=other) then raise exception 'cross-owner read'; end if;
 if (select count(*) from public.processing_queue_quality_v1 where project_id=p and subject_status='ACTIVE' and review_id is null)<>30 then raise exception 'quality population'; end if;
 if (select count(*) from public.processing_mapped_techniques_v1 where project_id=p)<>1 then raise exception 'legacy unique mapping count'; end if;
 x:=public.map_annotation_attack_v1(p,s,a,'t1059.001','20.1','AI_SUGGESTED','MENTION_ONLY',rationale,'PowerShell is mentioned.');
 y:=public.map_annotation_attack_v1(p,s,a,'T1059.001','20.1','AI_SUGGESTED','REPORTED_USE','A different later explanation.','PowerShell is mentioned.');
 if not (x->>'created')::boolean or not (y->>'replayed')::boolean or x->>'output_id'<>y->>'output_id' then raise exception 'create/replay mismatch'; end if;
 if not exists(select 1 from public.source_annotation_outputs where id=(x->>'output_id')::uuid and raw_value='PowerShell is mentioned.' and mapping_context='MENTION_ONLY' and mapping_origin='AI_SUGGESTED' and mapping_rationale=rationale and attack_catalog_release='20.1') then raise exception 'original mapping metadata not preserved'; end if;
 x:=public.map_annotation_attack_v1(p,s,b,'T1078','20.1','ANALYST_MAPPED','HYPOTHETICAL',rationale,'Synthetic passage 2');
 if (x->>'created')::boolean or x->>'target_id'<>'b6000000-0000-4000-8000-000000000002' then raise exception 'canonical existing technique not linked'; end if;
 if not exists(select 1 from public.mitre_techniques where id=(x->>'target_id')::uuid and description='Preserve existing notes' and technique_name='Analyst-authored name') then raise exception 'private legacy text overwritten'; end if;
 begin
  update public.mitre_techniques set technique_id='T9998' where id=(x->>'target_id')::uuid;
  raise exception 'pinned technique identity changed';
 exception when check_violation then null;end;
 update public.mitre_techniques set description='Updated analyst note' where id=(x->>'target_id')::uuid;
 if not exists(select 1 from public.mitre_techniques where id=(x->>'target_id')::uuid and description='Updated analyst note') then raise exception 'analyst content not editable'; end if;
 if (select count(*) from (select annotation_id from public.processing_queue_v1 where project_id=p and eligible and has_mitre order by created_at desc, annotation_id limit 1 offset 1) q)<>1 then raise exception 'filter-before-page'; end if;
 if (select count(*) from public.processing_queue_v1 where project_id=p and processing_state='IGNORED')<>0 then raise exception 'valid zero incorrect';end if;
 if (select count(*) from public.processing_queue_v1 where project_id=p and has_mitre)<>3 then raise exception 'mapping count incorrect'; end if;
 if (select count(*) from public.processing_queue_v1 where project_id=p and eligible and processing_state='UNPROCESSED')<>29 then raise exception 'mapping changed state'; end if;
 if (select count(*) from public.processing_mapped_techniques_v1 where project_id=p)<>3 then raise exception 'unique mapping count incorrect'; end if;
 if not exists(select 1 from public.source_annotation_outputs where source_annotation_id=legacy and normalized_value='T9999' and attack_catalog_release is null) then raise exception 'legacy provenance mutated'; end if;
 begin
  perform public.map_annotation_attack_v1(p,s,b,'T9999','20.1','ANALYST_MAPPED','MENTION_ONLY',rationale,'Synthetic passage 2');
  raise exception 'unknown id accepted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.map_annotation_attack_v1(p,s,b,'T1021','20.1','ANALYST_MAPPED','MENTION_ONLY',rationale,'wrong wording');
  raise exception 'stale wording accepted';
 exception when serialization_failure then null;end;
 if exists(select 1 from public.mitre_techniques where project_id=p and technique_id='T1021') then raise exception 'orphan target created'; end if;
 begin
  perform public.map_annotation_attack_v1(p,s,legacy,'T1021','20.1','ANALYST_MAPPED','MENTION_ONLY',rationale,'Synthetic passage 4');
  raise exception 'legacy geometry accepted';
 exception when insufficient_privilege then null;end;
 begin
  perform public.map_annotation_attack_v1(p,s,other,'T1078','20.1','ANALYST_MAPPED','MENTION_ONLY',rationale,'Private passage');
  raise exception 'cross-project annotation accepted';
 exception when insufficient_privilege then null;end;
 begin
  insert into public.source_annotation_outputs(project_id,source_annotation_id,output_type,output_action,target_label,mitre_technique_id,created_by) values(p,a,'MITRE_TECHNIQUE','LINKED','Bypass','b6000000-0000-4000-8000-000000000001',auth.uid());
  raise exception 'direct MITRE insert bypassed RPC';
 exception when insufficient_privilege then null;end;
 begin
  update public.attack_catalog_mapping_reference set name='modified' where attack_id='T1078';
  raise exception 'catalog mutation accepted';
 exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 if exists(select 1 from public.processing_queue_v1 where project_id='b2000000-0000-4000-8000-000000000001') then raise exception 'other owner queue disclosure'; end if;
 if exists(select 1 from public.source_annotation_outputs where project_id='b2000000-0000-4000-8000-000000000001') then raise exception 'other owner provenance disclosure';end if;
 begin
 perform public.map_annotation_attack_v1('b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','b5000000-0000-4000-8000-000000000001','T1059.001','20.1','ANALYST_MAPPED','MENTION_ONLY','Synthetic analyst rationale.','PowerShell is mentioned.');
 raise exception 'other owner mutation accepted';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role anon;
do $test$ begin
 begin
 perform 1 from public.processing_queue_v1;
 raise exception 'anon queue access';
 exception when insufficient_privilege then null;end;
 begin
 perform public.map_annotation_attack_v1(null,null,null,null,null,null,null,null,null);
 raise exception 'anon RPC accepted';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
