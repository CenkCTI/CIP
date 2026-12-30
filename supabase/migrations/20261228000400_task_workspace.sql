-- Task workflow and same-investigation research links.
alter type public.task_status add value if not exists 'BLOCKED';
alter type public.task_status add value if not exists 'IN_REVIEW';
alter table public.project_tasks
  add column task_type text not null default 'COLLECTION' check (task_type in ('COLLECTION','VALIDATION','ENRICHMENT','ANALYSIS','HYPOTHESIS_TESTING','MONITORING','REPORTING','REVIEW','OTHER')),
  add column outcome text not null default 'NOT_ASSESSED' check (outcome in ('NOT_ASSESSED','OBTAINED','PARTIAL','NOT_FOUND','INCONCLUSIVE')),
  add column outcome_notes text not null default '' check (char_length(outcome_notes) <= 10000),
  add column subtasks jsonb not null default '[]'::jsonb check (jsonb_typeof(subtasks) = 'array' and jsonb_array_length(subtasks) <= 50);

create table public.project_task_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  task_id uuid not null,
  note_id uuid,
  source_id uuid,
  evidence_id uuid,
  question_id uuid,
  requirement_id uuid,
  created_at timestamptz not null default now(),
  check (num_nonnulls(note_id, source_id, evidence_id, question_id, requirement_id) = 1),
  foreign key (project_id, task_id) references public.project_tasks(project_id,id) on delete cascade,
  foreign key (project_id, note_id) references public.research_notes(project_id,id) on delete cascade,
  foreign key (project_id, source_id) references public.sources(project_id,id) on delete cascade,
  foreign key (project_id, evidence_id) references public.evidence(project_id,id) on delete cascade,
  foreign key (project_id, question_id) references public.investigation_questions(project_id,id) on delete cascade,
  foreign key (project_id, requirement_id) references public.collection_requirements(project_id,id) on delete cascade,
  unique (project_id, task_id, note_id),
  unique (project_id, task_id, source_id),
  unique (project_id, task_id, evidence_id),
  unique (project_id, task_id, question_id),
  unique (project_id, task_id, requirement_id)
);
create index project_task_links_task_idx on public.project_task_links(project_id, task_id);
create index project_task_links_note_idx on public.project_task_links(project_id, note_id);
alter table public.project_task_links enable row level security;
revoke all on public.project_task_links from anon, authenticated;
grant select, insert, delete on public.project_task_links to authenticated;
create policy task_links_select on public.project_task_links for select to authenticated using (public.project_is_owned(project_id));
create policy task_links_insert on public.project_task_links for insert to authenticated with check (public.project_is_owned(project_id));
create policy task_links_delete on public.project_task_links for delete to authenticated using (public.project_is_owned(project_id));
