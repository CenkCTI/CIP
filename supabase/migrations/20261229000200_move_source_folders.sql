create or replace function public.move_source_folder_memberships(p_project_id uuid,p_folder_id uuid,p_source_ids uuid[]) returns void language plpgsql security invoker set search_path = '' as $$
begin
 if not public.project_is_owned(p_project_id) then raise exception 'Project access denied'; end if;
 if not exists(select 1 from public.source_folders where project_id=p_project_id and id=p_folder_id) then raise exception 'Folder not found'; end if;
 perform id from public.sources where project_id=p_project_id and id=any(p_source_ids) order by id for update;
 if exists(select 1 from unnest(p_source_ids) as x(id) where not exists(select 1 from public.sources s where s.project_id=p_project_id and s.id=x.id)) then raise exception 'Source not found'; end if;
 delete from public.source_folder_memberships where project_id=p_project_id and source_id=any(p_source_ids) and folder_id<>p_folder_id;
 insert into public.source_folder_memberships(project_id,folder_id,source_id) select p_project_id,p_folder_id,id from unnest(p_source_ids) as x(id) on conflict do nothing;
end; $$;
revoke all on function public.move_source_folder_memberships(uuid,uuid,uuid[]) from public,anon;
grant execute on function public.move_source_folder_memberships(uuid,uuid,uuid[]) to authenticated;
