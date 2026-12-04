-- PREVIEW-4C: explicit ATT&CK associations for Fusion filtering.
-- This view contains taxonomy links only. It never asserts observed behavior,
-- corroboration, attribution, campaign membership or analytical confidence.

create view public.fusion_attack_record_links_v1 with (security_invoker = true) as
select t.project_id, 'MITRE'::text as record_type, t.id as record_id, t.technique_id as attack_id
from public.mitre_techniques t
union all
select o.project_id, 'ANNOTATION'::text, o.source_annotation_id, t.technique_id
from public.source_annotation_outputs o
join public.mitre_techniques t on t.project_id=o.project_id and t.id=o.mitre_technique_id
where o.output_type='MITRE_TECHNIQUE'
union all
select r.project_id, 'ACTOR'::text, r.threat_actor_id, t.technique_id
from public.threat_actor_mitre_techniques r
join public.mitre_techniques t on t.project_id=r.project_id and t.id=r.mitre_technique_id
union all
select r.project_id, 'CAMPAIGN'::text, r.campaign_id, t.technique_id
from public.campaign_mitre_techniques r
join public.mitre_techniques t on t.project_id=r.project_id and t.id=r.mitre_technique_id
union all
select r.project_id, 'MALWARE'::text, r.malware_id, t.technique_id
from public.malware_mitre_techniques r
join public.mitre_techniques t on t.project_id=r.project_id and t.id=r.mitre_technique_id;

create view public.fusion_inventory_attack_v1 with (security_invoker = true) as
select i.*, coalesce(a.attack_ids,'{}'::text[]) as attack_ids
from public.fusion_inventory_annotation_quality_v1 i
left join lateral (
  select array_agg(distinct l.attack_id order by l.attack_id) as attack_ids
  from public.fusion_attack_record_links_v1 l
  where l.project_id=i.project_id and l.record_type=i.record_type and l.record_id=i.record_id
) a on true;

revoke all on public.fusion_attack_record_links_v1, public.fusion_inventory_attack_v1
  from public,anon,authenticated;
grant select on public.fusion_attack_record_links_v1, public.fusion_inventory_attack_v1
  to authenticated;

comment on view public.fusion_attack_record_links_v1 is
  'Explicit ATT&CK taxonomy associations only: direct techniques, annotation mappings, and existing actor/campaign/malware relationship rows. No co-occurrence inference.';
comment on view public.fusion_inventory_attack_v1 is
  'Fusion Inventory with server-filterable ATT&CK IDs. attack_ids do not mean confirmed or observed behavior.';
