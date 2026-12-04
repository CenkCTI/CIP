-- Runs after PREVIEW-4E in the same disposable database.
insert into public.threat_actor_mitre_techniques(project_id,threat_actor_id,mitre_technique_id)
select project_id,'c7000000-0000-4000-8000-000000000001',id from public.mitre_techniques where project_id='b2000000-0000-4000-8000-000000000001' and technique_id in ('T1059.001','T9999');
insert into public.source_annotation_outputs(project_id,source_annotation_id,output_type,output_action,mapping_origin,target_label,threat_actor_id,created_by)
values ('b2000000-0000-4000-8000-000000000001','b5000000-0000-4000-8000-000000000002','THREAT_ACTOR','LINKED','ANALYST_MAPPED','Synthetic actor','c7000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001';a uuid:='c7000000-0000-4000-8000-000000000001';
 c uuid:='c8000000-0000-4000-8000-000000000001';m uuid:='c9000000-0000-4000-8000-000000000001';s record;comparison jsonb;
begin
 select * into strict s from public.attack_profile_summary_v1 where project_id=p and profile_type='ACTOR' and profile_id=a;
 if s.unique_techniques<>3 or s.parent_techniques<>1 or s.subtechniques<>1 or s.unresolved<>1 or s.tactic_memberships<=s.unique_techniques then raise exception 'incorrect actor summary';end if;
 if (select sum(technique_count) from public.attack_profile_tactics_v1 where project_id=p and profile_type='ACTOR' and profile_id=a)<>s.tactic_memberships then raise exception 'multi-tactic distribution mismatch';end if;
 if (select count(*) from public.attack_profile_techniques_v1 where project_id=p and profile_type='CAMPAIGN' and profile_id=c)<>1 or
    (select count(*) from public.attack_profile_techniques_v1 where project_id=p and profile_type='MALWARE' and profile_id=m)<>1 then raise exception 'incorrect campaign or malware association';end if;
 if (select count(*) from public.attack_profile_mapping_context_v1 where project_id=p and profile_type='ACTOR' and profile_id=a)<>1 then raise exception 'exact annotation provenance missing or inflated';end if;
 if not exists(select 1 from public.attack_profile_mapping_context_v1 where project_id=p and profile_type='ACTOR' and profile_id=a and attack_id='T1078' and mapping_context='HYPOTHETICAL') then raise exception 'mapping context lost';end if;
 if exists(select 1 from public.attack_profile_mapping_context_v1 where project_id=p and profile_type in ('CAMPAIGN','MALWARE')) then raise exception 'inferred entity behavior from technique overlap';end if;
 comparison:=public.compare_attack_profiles_v1(p,'ACTOR',a,'MALWARE',m);
 if comparison->>'shared'<>'1' or comparison->>'only_a'<>'2' or comparison->>'only_b'<>'0' then raise exception 'incorrect comparison';end if;
 begin perform public.compare_attack_profiles_v1(p,'ACTOR',a,'CAMPAIGN','00000000-0000-4000-8000-000000000099');raise exception 'unknown target accepted';exception when insufficient_privilege then null;end;
 begin insert into public.threat_actor_mitre_techniques(project_id,threat_actor_id,mitre_technique_id)
 values ('b2000000-0000-4000-8000-000000000002',a,'b6000000-0000-4000-8000-000000000002');raise exception 'cross-project association accepted';
 exception when insufficient_privilege or foreign_key_violation then null;end;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 if exists(select 1 from public.attack_profile_techniques_v1 where project_id='b2000000-0000-4000-8000-000000000001') or
 exists(select 1 from public.attack_profile_mapping_context_v1 where project_id='b2000000-0000-4000-8000-000000000001') then raise exception 'cross-owner profile disclosure';end if;
 begin perform public.compare_attack_profiles_v1('b2000000-0000-4000-8000-000000000001','ACTOR','c7000000-0000-4000-8000-000000000001','MALWARE','c9000000-0000-4000-8000-000000000001');raise exception 'cross-owner comparison accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role anon;
do $test$ begin
 begin perform 1 from public.attack_profile_techniques_v1;raise exception 'anon profile access';exception when insufficient_privilege then null;end;
 begin perform public.compare_attack_profiles_v1(null,null,null,null,null);raise exception 'anon comparison';exception when insufficient_privilege then null;end;
end $test$;
reset role;
