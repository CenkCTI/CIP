-- PREVIEW-4G: one concise analyst-owned opportunity per Investigation technique, not a detection rule or coverage inventory.
create table public.technique_detection_opportunities (
 project_id uuid not null references public.projects(id) on delete cascade,
 mitre_technique_id uuid not null,
 required_telemetry text not null default '' check(char_length(required_telemetry)<=4000),
 detection_idea text not null check(char_length(btrim(detection_idea)) between 3 and 4000),
 false_positives text not null default '' check(char_length(false_positives)<=4000),
 collection_limitations text not null default '' check(char_length(collection_limitations)<=4000),
 analyst_notes text not null default '' check(char_length(analyst_notes)<=4000),
 evidence_id uuid,
 revision integer not null default 1 check(revision>0),
 created_by uuid not null references auth.users(id),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(project_id,mitre_technique_id),
 foreign key(project_id,mitre_technique_id) references public.mitre_techniques(project_id,id) on delete cascade,
 foreign key(project_id,evidence_id) references public.evidence(project_id,id) on delete restrict
);
alter table public.technique_detection_opportunities enable row level security;
revoke all on public.technique_detection_opportunities from public,anon,authenticated;
grant select on public.technique_detection_opportunities to authenticated;
create policy detection_opportunity_read on public.technique_detection_opportunities for select to authenticated using(public.project_is_owned(project_id));
create function public.save_detection_opportunity_v1(p_project uuid,p_technique uuid,p_expected integer,p_telemetry text,p_idea text,p_false_positives text,p_limitations text,p_notes text,p_evidence uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare next_revision integer;
begin
 if auth.uid() is null or not public.project_is_owned(p_project) then raise exception 'NOT_FOUND' using errcode='42501';end if;
 if not exists(select 1 from public.mitre_techniques where project_id=p_project and id=p_technique) or
 (p_evidence is not null and not exists(select 1 from public.evidence where project_id=p_project and id=p_evidence)) then raise exception 'NOT_FOUND' using errcode='42501';end if;
 if p_expected=0 then
  insert into public.technique_detection_opportunities(project_id,mitre_technique_id,required_telemetry,detection_idea,false_positives,collection_limitations,analyst_notes,evidence_id,created_by)
  values(p_project,p_technique,p_telemetry,p_idea,p_false_positives,p_limitations,p_notes,p_evidence,auth.uid())
  on conflict do nothing returning revision into next_revision;
 else
  update public.technique_detection_opportunities set required_telemetry=p_telemetry,detection_idea=p_idea,false_positives=p_false_positives,
  collection_limitations=p_limitations,analyst_notes=p_notes,evidence_id=p_evidence,revision=revision+1,updated_at=clock_timestamp()
  where project_id=p_project and mitre_technique_id=p_technique and revision=p_expected returning revision into next_revision;
 end if;
 if next_revision is null then raise exception 'EDIT_CONFLICT' using errcode='40001';end if;
 return next_revision;
end $$;
revoke all on function public.save_detection_opportunity_v1(uuid,uuid,integer,text,text,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.save_detection_opportunity_v1(uuid,uuid,integer,text,text,text,text,text,uuid) to authenticated;
