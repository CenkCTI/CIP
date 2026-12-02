-- Runs after PREVIEW-4B acceptance in the same disposable database.
insert into public.threat_actors(id,project_id,name) values
 ('c7000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic actor');
insert into public.campaigns(id,project_id,name) values
 ('c8000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic campaign');
insert into public.malware(id,project_id,name) values
 ('c9000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic malware');
insert into public.threat_actor_mitre_techniques(project_id,threat_actor_id,mitre_technique_id) values
 ('b2000000-0000-4000-8000-000000000001','c7000000-0000-4000-8000-000000000001','b6000000-0000-4000-8000-000000000002');
insert into public.campaign_mitre_techniques(project_id,campaign_id,mitre_technique_id) values
 ('b2000000-0000-4000-8000-000000000001','c8000000-0000-4000-8000-000000000001','b6000000-0000-4000-8000-000000000002');
insert into public.malware_mitre_techniques(project_id,malware_id,mitre_technique_id) values
 ('b2000000-0000-4000-8000-000000000001','c9000000-0000-4000-8000-000000000001','b6000000-0000-4000-8000-000000000002');

set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001';
begin
 if not exists(select 1 from public.fusion_inventory_attack_v1 where project_id=p and record_type='ANNOTATION'
   and record_id='b5000000-0000-4000-8000-000000000001' and attack_ids @> array['T1059.001']) then
  raise exception 'annotation ATT&CK mapping absent from Fusion';end if;
 if not exists(select 1 from public.fusion_inventory_attack_v1 where project_id=p and record_type='MITRE'
   and attack_ids @> array['T1059.001']) then raise exception 'direct technique absent from Fusion';end if;
 if not exists(select 1 from public.fusion_inventory_attack_v1 where project_id=p and record_type='ACTOR'
   and record_id='c7000000-0000-4000-8000-000000000001' and attack_ids @> array['T1078']) then
  raise exception 'explicit actor relationship absent';end if;
 if not exists(select 1 from public.fusion_inventory_attack_v1 where project_id=p and record_type='CAMPAIGN'
   and record_id='c8000000-0000-4000-8000-000000000001' and attack_ids @> array['T1078']) then
  raise exception 'explicit campaign relationship absent';end if;
 if not exists(select 1 from public.fusion_inventory_attack_v1 where project_id=p and record_type='MALWARE'
   and record_id='c9000000-0000-4000-8000-000000000001' and attack_ids @> array['T1078']) then
  raise exception 'explicit malware relationship absent';end if;
 if exists(select 1 from public.fusion_inventory_attack_v1 where project_id=p and record_type='SOURCE'
   and attack_ids @> array['T1059.001']) then raise exception 'source co-occurrence inferred as technique association';end if;
 if (select count(*) from public.fusion_inventory_attack_v1 where project_id=p and attack_ids @> array['T1059.001'])<>2 then
  raise exception 'ATT&CK filter population or unique count incorrect';end if;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 if exists(select 1 from public.fusion_inventory_attack_v1 where project_id='b2000000-0000-4000-8000-000000000001') then
  raise exception 'other owner Fusion ATT&CK disclosure';end if;
end $test$;
reset role;
set role anon;
do $test$ begin
 begin perform 1 from public.fusion_inventory_attack_v1;raise exception 'anonymous Fusion ATT&CK read';
 exception when insufficient_privilege then null;end;
end $test$;
reset role;
