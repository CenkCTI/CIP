create table public.source_folders (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects(id) on delete cascade,
 parent_id uuid, name text not null check(length(btrim(name)) between 1 and 160),
 unique(project_id,id), unique nulls not distinct(project_id,parent_id,name),
 foreign key(project_id,parent_id) references public.source_folders(project_id,id) on delete cascade,
 check(parent_id is distinct from id)
);
create table public.source_folder_memberships (
 project_id uuid not null, folder_id uuid not null, source_id uuid not null,
 primary key(project_id,folder_id,source_id),
 foreign key(project_id,folder_id) references public.source_folders(project_id,id) on delete cascade,
 foreign key(project_id,source_id) references public.sources(project_id,id) on delete cascade
);
alter table public.source_folders enable row level security;
alter table public.source_folder_memberships enable row level security;
create policy folder_owner on public.source_folders for all to authenticated using(public.project_is_owned(project_id)) with check(public.project_is_owned(project_id));
create policy membership_owner on public.source_folder_memberships for all to authenticated using(public.project_is_owned(project_id)) with check(public.project_is_owned(project_id));
revoke all on public.source_folders,public.source_folder_memberships from anon,authenticated;
grant select,insert,delete on public.source_folders to authenticated;
grant update(name) on public.source_folders to authenticated;
grant select,insert,delete on public.source_folder_memberships to authenticated;
create index source_folder_membership_source_idx on public.source_folder_memberships(project_id,source_id);
