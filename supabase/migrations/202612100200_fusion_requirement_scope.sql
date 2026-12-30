-- Keep legacy provenance and manual assignment columns intact.
-- Direct: passage-level IR links inherited by its extracted records, explicit
-- manual record assignments, and source-level links only on SOURCE records.
-- Inherited: source-level links not already direct for this record/IR.
create view public.fusion_inventory_requirement_scope_v1
with (security_invoker = true) as
select i.*,
  d.direct_requirement_ids,
  array(select distinct rid from unnest(i.requirement_ids) as u(rid)
    where not (rid = any(d.direct_requirement_ids)) order by rid) as inherited_requirement_ids,
  array(select distinct rid from unnest(i.requirement_ids || i.assigned_requirement_ids) as u(rid)
    order by rid) as all_requirement_ids
from public.fusion_inventory_attack_v1 i
cross join lateral (
  select array(
    select ar.requirement_id from public.source_annotation_requirement_links ar
    where ar.project_id=i.project_id and ar.annotation_id=any(i.annotation_ids)
    union
    select sr.requirement_id from public.source_requirement_links sr
    where i.record_type='SOURCE' and sr.project_id=i.project_id and sr.source_id=i.record_id
    union
    select unnest(i.assigned_requirement_ids)
    order by 1
  ) as direct_requirement_ids
) d;

revoke all on public.fusion_inventory_requirement_scope_v1 from public, anon, authenticated;
grant select on public.fusion_inventory_requirement_scope_v1 to authenticated;
comment on view public.fusion_inventory_requirement_scope_v1 is
  'Distinct canonical records; direct passage/manual links versus inherited-only source associations. Association is not corroboration. Exact filtering before pagination.';
