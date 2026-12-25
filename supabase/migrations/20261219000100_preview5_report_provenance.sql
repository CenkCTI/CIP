-- Requires 202612040101. Fail before changing anything on an incomplete baseline.
do $$ begin
 if to_regclass('public.structured_frozen_outputs') is null then
   raise exception 'preview5_requires_structured_frozen_outputs';
 end if;
end $$;

create unique index preview5_frozen_identity on public.structured_frozen_outputs(project_id,session_id,id);

create table public.report_reference_state (
 project_id uuid not null, report_id uuid primary key, generation bigint not null check(generation>=0),
 foreign key(project_id,report_id) references public.reports(project_id,id) on delete cascade
);

create table public.report_analytical_references (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null, report_id uuid not null,
 judgment_id uuid, revision_id uuid, session_id uuid, output_id uuid,
 purpose text not null check (purpose in ('SUPPORTING','CONTRADICTING','LIMITATION','CONTEXT','METHOD','CITATION','CHANGE_CONDITION')),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1258291),
 linked_at timestamptz not null default clock_timestamp(), linked_by uuid not null,
 foreign key(project_id,report_id) references public.reports(project_id,id) on delete cascade,
 foreign key(project_id,judgment_id,revision_id) references public.structured_judgment_revisions(project_id,judgment_id,id),
 foreign key(project_id,session_id,output_id) references public.structured_frozen_outputs(project_id,session_id,id),
 check ((judgment_id is not null and revision_id is not null and session_id is null and output_id is null)
     or (judgment_id is null and revision_id is null and session_id is not null and output_id is not null)),
 unique(report_id,revision_id,purpose), unique(report_id,output_id,purpose)
);
create index preview5_judgment_lookup on public.report_analytical_references(project_id,judgment_id,revision_id);
create index preview5_session_lookup on public.report_analytical_references(project_id,session_id,output_id);

-- No live source FK on the historical copy. Empty arrays distinguish new versions from legacy ones.
create table public.report_version_provenance (
 project_id uuid not null, report_id uuid not null, version_id uuid primary key,
 generation bigint not null, draft_revision bigint not null,
 bindings jsonb not null check(jsonb_typeof(bindings)='array' and octet_length(bindings::text)<=4194304),
 foreign key(project_id,report_id,version_id) references public.report_versions(project_id,report_id,id)
);
create index preview5_history_lookup on public.report_version_provenance(project_id,report_id);
create trigger preview5_immutable before update or delete on public.report_version_provenance
 for each row execute function public.guard_version_reference();

do $$ declare t text; begin
 foreach t in array array['report_reference_state','report_analytical_references','report_version_provenance'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
   execute format('grant select on public.%I to authenticated',t);
   execute format('create policy owner_read on public.%I for select to authenticated using (public.project_is_owned(project_id))',t);
 end loop;
end $$;

-- Existing INSERT/DELETE clients also participate in the same serialization order.
create function public.track_report_binding_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare p uuid; r uuid;
begin
 if tg_op='DELETE' then p:=old.project_id; r:=old.report_id;
 else p:=new.project_id; r:=new.report_id; end if;
 perform 1 from public.reports where project_id=p and id=r for update;
 if found then
   insert into public.report_reference_state(project_id,report_id,generation) values(p,r,1)
   on conflict(report_id) do update set generation=public.report_reference_state.generation+1;
 end if;
 return null;
end $$;
revoke all on function public.track_report_binding_v1() from public,anon,authenticated,service_role;
create trigger preview5_track_legacy after insert or delete on public.report_references
 for each row execute function public.track_report_binding_v1();
create trigger preview5_track after insert or delete on public.report_analytical_references
 for each row execute function public.track_report_binding_v1();

create function public.freeze_report_bindings_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare d bigint;
begin
 select draft_revision into strict d from public.reports where project_id=new.project_id and id=new.report_id for update;
 insert into public.report_version_provenance(project_id,report_id,version_id,generation,draft_revision,bindings)
 select new.project_id,new.report_id,new.id,
   coalesce((select generation from public.report_reference_state where report_id=new.report_id),0),d,
   coalesce(jsonb_agg(to_jsonb(b)-'project_id'-'report_id' order by b.linked_at,b.id),'[]'::jsonb)
 from public.report_analytical_references b where b.project_id=new.project_id and b.report_id=new.report_id;
 return new;
end $$;
revoke all on function public.freeze_report_bindings_v1() from public,anon,authenticated,service_role;
create trigger preview5_capture after insert on public.report_versions
 for each row execute function public.freeze_report_bindings_v1();

create function public.lock_report_basis_v1(p uuid,r uuid,d bigint,g bigint) returns void
language plpgsql set search_path='' as $$
declare actual bigint;
begin
 select x.draft_revision into actual from public.reports x join public.projects y on y.id=x.project_id
 where x.project_id=p and x.id=r and y.owner_id=auth.uid() and x.lifecycle_status<>'ARCHIVED' for update of x,y;
 if not found then raise exception 'report_unavailable' using errcode='42501'; end if;
 if d is null or actual is distinct from d or g is distinct from
   coalesce((select generation from public.report_reference_state where report_id=r),0)
 then raise exception 'report_basis_changed' using errcode='40001'; end if;
end $$;
revoke all on function public.lock_report_basis_v1(uuid,uuid,bigint,bigint) from public,anon,authenticated,service_role;

-- Exact retries of the last successful change return its receipt. Any intervening
-- write invalidates the receipt through the monotonically increasing generation.
alter table public.report_reference_state add column last_request jsonb, add column last_result jsonb;

create function public.change_report_basis_v1(p uuid,r uuid,d bigint,g bigint,
 op text,target uuid,pin uuid,purpose_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 s jsonb; bid uuid; n bigint; req jsonb; result jsonb;
begin
 if op is null or op not in ('JUDGMENT','SESSION','UNLINK') or target is null
   or (op='UNLINK' and (pin is not null or purpose_code is not null))
   or (op<>'UNLINK' and (pin is null or purpose_code is null or length(purpose_code)>20))
 then raise exception 'invalid_binding' using errcode='22023'; end if;
 req:=jsonb_build_array(auth.uid(),d,g,op,target,pin,purpose_code);
 begin
   perform public.lock_report_basis_v1(p,r,d,g);
 exception when serialization_failure then
   select st.last_result into result from public.report_reference_state st
    join public.reports x on x.id=st.report_id and x.project_id=st.project_id
    join public.projects y on y.id=x.project_id
    where st.project_id=p and st.report_id=r and y.owner_id=auth.uid() and x.draft_revision=d
    and st.last_request=req and st.generation=(st.last_result->>'generation')::bigint;
   if found then return result; end if;
   raise;
 end;
 if op='UNLINK' then
   delete from public.report_analytical_references where project_id=p and report_id=r and id=target returning id into bid;
 else
   if op='JUDGMENT' then
     select jsonb_build_object('schema',1,'kind',op,'title',j.title,'revision',j.revision,
       'status',j.status,'confidence',j.confidence,'questionId',j.question_id,'savedAt',j.saved_at,
       'data',j.data,'basisHash',j.basis_hash,'basis',coalesce((
        select jsonb_agg(jsonb_build_object('role',b.role,'recordId',b.record_id,'binding',b.binding)
         order by b.role,b.record_id) from public.structured_judgment_basis b
        where b.project_id=p and b.judgment_id=target and b.version_id=pin),'[]'::jsonb))
     into s from public.structured_judgment_revisions j
      where j.project_id=p and j.judgment_id=target and j.id=pin;
   else
     select jsonb_build_object('schema',1,'kind',op,'revision',f.source_revision,'sourceToken',f.source_token,
       'outputType',f.output_type,'renderer',f.renderer_version,'selection',f.selection,
       'fingerprint',f.content_fingerprint,'payload',f.payload,'savedAt',f.created_at)
     into s from public.structured_frozen_outputs f
      where f.project_id=p and f.session_id=target and f.id=pin and f.source_kind='SESSION'
       and f.schema_version=1 and f.renderer_version=1
       and f.payload->>'contract'='citem.analytical-output.v1' and f.payload->>'captureMode'='FROZEN'
       and f.payload->>'outputId'=f.id::text and f.payload->'source'->>'revision'=f.source_revision::text;
   end if;
   if s is null then raise exception 'binding_unavailable' using errcode='42501'; end if;
   insert into public.report_analytical_references(project_id,report_id,judgment_id,revision_id,session_id,output_id,purpose,snapshot,linked_by)
    values(p,r,case when op='JUDGMENT' then target end,case when op='JUDGMENT' then pin end,
      case when op='SESSION' then target end,case when op='SESSION' then pin end,purpose_code,s,auth.uid())
    on conflict do nothing returning id into bid;
   if bid is null then
     select id into bid from public.report_analytical_references where project_id=p and report_id=r
       and purpose=purpose_code and ((op='SESSION' and output_id=pin) or (op='JUDGMENT' and revision_id=pin));
   end if;
   if (select count(*)>100 or sum(octet_length(to_jsonb(b)::text)+2)>4194304
       from public.report_analytical_references b where b.report_id=r)
   then raise exception 'report_basis_limit' using errcode='22023'; end if;
 end if;
 if bid is null then raise exception 'binding_unavailable' using errcode='42501'; end if;
 select generation into strict n from public.report_reference_state where report_id=r;
 result:=jsonb_build_object('bindingId',bid,'generation',n);
 update public.report_reference_state set last_request=req,last_result=result where report_id=r;
 return result;
end $$;
revoke all on function public.change_report_basis_v1(uuid,uuid,bigint,bigint,text,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.change_report_basis_v1(uuid,uuid,bigint,bigint,text,uuid,uuid,text) to authenticated;

create function public.create_checked_report_version_v1(p uuid,r uuid,d bigint,g bigint,expected_number integer,fields jsonb)
returns public.report_versions language plpgsql security definer set search_path='' as $$
begin
 perform public.lock_report_basis_v1(p,r,d,g);
 if expected_number is distinct from (select current_version_number from public.reports where project_id=p and id=r)
 then raise exception 'report_version_changed' using errcode='40001'; end if;
 if jsonb_typeof(fields) is distinct from 'object' or octet_length(fields::text)>524288
    or exists(select from unnest(array['changeSummary','executiveSummary','keyJudgments','confidence','intelligenceGaps','recommendations']) as k
              where jsonb_typeof(fields->k) is distinct from 'string')
 then raise exception 'invalid_metadata' using errcode='22023'; end if;
 return public.create_report_version(p,r,fields->>'changeSummary',fields->>'executiveSummary',
   fields->>'keyJudgments',fields->>'confidence',fields->>'intelligenceGaps',fields->>'recommendations');
end $$;
revoke all on function public.create_checked_report_version_v1(uuid,uuid,bigint,bigint,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.create_checked_report_version_v1(uuid,uuid,bigint,bigint,integer,jsonb) to authenticated;

-- A single statement returns a consistent draft token and lightweight review list.
-- Reading a version never consults live analytical sources.
create function public.read_report_basis_v1(p uuid,r uuid,v uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 select case when v is not null then
   (select coalesce((select jsonb_build_object('generation',h.generation,'draft',h.draft_revision,'bindings',h.bindings)
      from public.report_version_provenance h where h.project_id=p and h.report_id=r and h.version_id=v),
      '{"legacy":true}'::jsonb) from public.report_versions x where x.project_id=p and x.report_id=r and x.id=v)
 else jsonb_build_object('draft',a.draft_revision,'versionNumber',a.current_version_number,'generation',coalesce(st.generation,0),
   'bindings',coalesce((select jsonb_agg(jsonb_build_object(
     'id',b.id,'purpose',b.purpose,'linkedAt',b.linked_at,'kind',b.snapshot->>'kind',
     'target',coalesce(b.judgment_id,b.session_id),'pin',coalesce(b.revision_id,b.output_id),
     'label',coalesce(b.snapshot->>'title',b.snapshot->>'outputType'),'revision',b.snapshot->'revision',
     'latestRevision',coalesce((select max(j.revision) from public.structured_judgment_revisions j
         where j.project_id=p and j.judgment_id=b.judgment_id),
       (select s.revision from public.structured_analysis_sessions s where s.project_id=p and s.id=b.session_id))
     ) order by b.linked_at,b.id) from public.report_analytical_references b
     where b.project_id=p and b.report_id=r),'[]'::jsonb)) end
 from public.reports a left join public.report_reference_state st on st.report_id=a.id and st.project_id=a.project_id
 where a.project_id=p and a.id=r and public.project_is_owned(p)
$$;
revoke all on function public.read_report_basis_v1(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_report_basis_v1(uuid,uuid,uuid) to authenticated;
