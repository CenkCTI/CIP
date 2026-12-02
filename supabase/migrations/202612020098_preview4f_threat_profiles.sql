-- PREVIEW-4F: read-only profiles from existing explicit relationships.
-- No additional entity-to-technique relationship graph is persisted.
create view public.attack_profile_techniques_v1 with (security_invoker=true) as
with links as (
  select project_id,'ACTOR'::text as profile_type,threat_actor_id as profile_id,
    mitre_technique_id,id as relationship_id,created_at as linked_at,'threat_actor_mitre_techniques'::text as relationship_table
  from public.threat_actor_mitre_techniques
  union all
  select project_id,'CAMPAIGN',campaign_id,mitre_technique_id,id,created_at,'campaign_mitre_techniques'
  from public.campaign_mitre_techniques
  union all
  select project_id,'MALWARE',malware_id,mitre_technique_id,id,created_at,'malware_mitre_techniques'
  from public.malware_mitre_techniques
)
select l.*,t.technique_id as attack_id,t.technique_name as analyst_name,
  t.tactic as analyst_tactic,t.description as analyst_description,
  c.name as official_name,c.release_version,coalesce(c.tactics,'{}'::text[]) as official_tactics,
  c.revoked,c.deprecated,
  case when c.attack_id is null then 'LEGACY_UNVERIFIED'
       when c.revoked then 'REVOKED' when c.deprecated then 'DEPRECATED' else 'CATALOG_MATCHED' end as catalog_status,
  case when c.attack_id is null then 'UNRESOLVED'
       when strpos(c.attack_id,'.')>0 then 'SUBTECHNIQUE' else 'TECHNIQUE' end as technique_kind
from links l join public.mitre_techniques t on t.project_id=l.project_id and t.id=l.mitre_technique_id
left join public.attack_catalog_mapping_reference c on c.release_version='20.1' and c.attack_id=t.technique_id;

create view public.attack_profile_summary_v1 with (security_invoker=true) as
select project_id,profile_type,profile_id,count(distinct mitre_technique_id)::integer as unique_techniques,
  coalesce(sum(cardinality(official_tactics)),0)::integer as tactic_memberships,
  count(*) filter(where technique_kind='TECHNIQUE')::integer as parent_techniques,
  count(*) filter(where technique_kind='SUBTECHNIQUE')::integer as subtechniques,
  count(*) filter(where technique_kind='UNRESOLVED')::integer as unresolved
from public.attack_profile_techniques_v1 group by project_id,profile_type,profile_id;

create view public.attack_profile_tactics_v1 with (security_invoker=true) as
select t.project_id,t.profile_type,t.profile_id,x.tactic,count(distinct t.mitre_technique_id)::integer as technique_count
from public.attack_profile_techniques_v1 t cross join lateral unnest(t.official_tactics) x(tactic)
group by t.project_id,t.profile_type,t.profile_id,x.tactic;

-- An annotation must independently link both exact entities AND the canonical
-- profile technique. This is shared provenance context, not relationship proof.
create view public.attack_profile_mapping_context_v1 with (security_invoker=true) as
select p.project_id,p.profile_type,p.profile_id,p.mitre_technique_id,p.attack_id,
  m.id as mapping_id,e.id as entity_output_id,a.id as annotation_id,a.source_id,s.title as source_title,
  a.page_number,m.raw_value as source_wording,m.mapping_origin::text,m.output_action::text,
  m.mapping_context,m.mapping_rationale,m.attack_catalog_release,e.mapping_origin::text as entity_mapping_origin,
  s.evidence_id,s.archived_at,m.created_at,
  q.source_reliability,q.source_reliability_stale,q.credibility,q.stale as credibility_stale,q.subject_status
from public.attack_profile_techniques_v1 p
join public.source_annotation_outputs m on m.project_id=p.project_id and m.mitre_technique_id=p.mitre_technique_id and m.output_type='MITRE_TECHNIQUE'
join public.source_annotation_outputs e on e.project_id=m.project_id and e.source_annotation_id=m.source_annotation_id
  and ((p.profile_type='ACTOR' and e.output_type='THREAT_ACTOR' and e.threat_actor_id=p.profile_id)
    or (p.profile_type='CAMPAIGN' and e.output_type='CAMPAIGN' and e.campaign_id=p.profile_id)
    or (p.profile_type='MALWARE' and e.output_type='MALWARE' and e.malware_id=p.profile_id))
join public.source_annotations a on a.project_id=m.project_id and a.id=m.source_annotation_id
join public.sources s on s.project_id=a.project_id and s.id=a.source_id
left join public.annotation_credibility_current_v1 q on q.project_id=a.project_id and q.annotation_id=a.id;

revoke all on public.attack_profile_techniques_v1,public.attack_profile_summary_v1,
  public.attack_profile_tactics_v1,public.attack_profile_mapping_context_v1 from public,anon,authenticated;
grant select on public.attack_profile_techniques_v1,public.attack_profile_summary_v1,
  public.attack_profile_tactics_v1,public.attack_profile_mapping_context_v1 to authenticated;

-- Comparison accepts only two existing profiles in the same owned Investigation.
-- Counts are exact; lists are bounded and explicitly marked. No similarity score.
create function public.compare_attack_profiles_v1(p_project uuid,p_type_a text,p_id_a uuid,p_type_b text,p_id_b uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.project_is_owned(p_project) then raise exception 'NOT_FOUND' using errcode='42501';end if;
 if not coalesce(case p_type_a
   when 'ACTOR' then exists(select 1 from public.threat_actors where project_id=p_project and id=p_id_a)
   when 'CAMPAIGN' then exists(select 1 from public.campaigns where project_id=p_project and id=p_id_a)
   when 'MALWARE' then exists(select 1 from public.malware where project_id=p_project and id=p_id_a) end,false)
 or not coalesce(case p_type_b
   when 'ACTOR' then exists(select 1 from public.threat_actors where project_id=p_project and id=p_id_b)
   when 'CAMPAIGN' then exists(select 1 from public.campaigns where project_id=p_project and id=p_id_b)
   when 'MALWARE' then exists(select 1 from public.malware where project_id=p_project and id=p_id_b) end,false)
 then raise exception 'PROFILE_NOT_FOUND' using errcode='42501';end if;
 with a as (select mitre_technique_id,attack_id,coalesce(official_name,analyst_name) as name from public.attack_profile_techniques_v1
    where project_id=p_project and profile_type=p_type_a and profile_id=p_id_a),
 b as (select mitre_technique_id,attack_id,coalesce(official_name,analyst_name) as name from public.attack_profile_techniques_v1
    where project_id=p_project and profile_type=p_type_b and profile_id=p_id_b),
 grouped as (select coalesce(a.mitre_technique_id,b.mitre_technique_id) as technique_id,
    coalesce(a.attack_id,b.attack_id) as attack_id,coalesce(a.name,b.name) as name,
    case when a.mitre_technique_id is null then 'only_b' when b.mitre_technique_id is null then 'only_a' else 'shared' end as kind
    from a full join b using(mitre_technique_id)),
 ranked as (select *,row_number() over(partition by kind order by attack_id,technique_id) as position from grouped)
 select jsonb_build_object(
   'shared',count(*) filter(where kind='shared'),'only_a',count(*) filter(where kind='only_a'),'only_b',count(*) filter(where kind='only_b'),
   'items',coalesce(jsonb_agg(jsonb_build_object('technique_id',technique_id,'attack_id',attack_id,'name',name,'kind',kind)
     order by kind,position) filter(where position<=50),'[]'::jsonb)) into result from ranked;
 return result;
end $$;
revoke all on function public.compare_attack_profiles_v1(uuid,text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.compare_attack_profiles_v1(uuid,text,uuid,text,uuid) to authenticated;
