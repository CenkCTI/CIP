create unique index structured_unique_analysis_relationship on public.structured_analysis_entries(
  session_id,(data->>'sessionId'),(data->>'type')) where kind='RELATION' and not archived;
create index structured_material_reverse_lookup on public.structured_analysis_entries(
  project_id,(data->>'type'),(data->>'recordId'),session_id) where kind='MATERIAL' and not archived;
create index structured_feedback_reverse_lookup on public.structured_analysis_entries(
  project_id,(data->>'recordId'),session_id) where kind in ('FEEDBACK','CONVERSION') and not archived;

create view public.structured_judgment_sessions_v1 with (security_invoker=true) as
select j.project_id,j.judgment_id,j.title,j.status,b.record_id as session_id
from (
  select distinct on(project_id,judgment_id) project_id,judgment_id,id,title,status
  from public.structured_judgment_revisions order by project_id,judgment_id,revision desc
) j
join public.structured_judgment_basis b on b.project_id=j.project_id and b.version_id=j.id and b.role='SESSION';
revoke all on public.structured_judgment_sessions_v1 from public,anon,authenticated;
grant select on public.structured_judgment_sessions_v1 to authenticated;

create function public.structured_validate_entry_commit_v1() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' and ((new.kind='IDEA' and (select count(*) from public.structured_analysis_entries
    where session_id=new.session_id and kind=new.kind)>=300)
    or (new.kind='ASSUMPTION' and (select count(*) from public.structured_analysis_entries
    where session_id=new.session_id and kind=new.kind)>=200))
    then raise exception 'METHOD_ENTRY_LIMIT' using errcode='22023';end if;
  if new.kind='ACH_EVIDENCE' and not new.archived and exists(
    select 1 from public.structured_analysis_dependencies_v1 d where d.project_id=new.project_id and d.session_id=new.session_id
      and d.id in (select value::uuid from jsonb_array_elements_text(new.data->'materialIds'))
      and d.current_basis is distinct from d.data->'basis'
  ) then raise exception 'REVIEW_LINKED_MATERIAL_FIRST' using errcode='40001';end if;
  return new;
end
$$;
revoke all on function public.structured_validate_entry_commit_v1() from public,anon,authenticated;
create trigger structured_entry_commit_control before insert or update on public.structured_analysis_entries
  for each row execute function public.structured_validate_entry_commit_v1();
