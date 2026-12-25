-- Additive, after Preview 5 provenance. Only project-scoped projections enter the picker.
create view public.report_materials_v1 with (security_invoker=true) as
with items(project_id,kind,id,title,summary,stamp,details,scope_type,scope_id) as (
 select f.project_id,f.record_type::text,f.record_id,f.title::text,left(f.summary,2000),f.updated_at,
 jsonb_strip_nulls(jsonb_build_object('status',f.processing_state,'source',s.id,
 'publisher',s.publisher,'verification',s.verification_state,'sourceTitle',s.title,
 'published',s.published_at,'accessed',s.accessed_at,'sourceUpdated',s.updated_at,
 'url',case when s.url ~ '^https?://[^?@#[:space:]]+$' then s.url end,
 'page',a.page_number,'claim',c.claim_summary,'annotation',left(a.selected_text,1200))),
 f.record_type::text,f.record_id
 from public.fusion_inventory_requirement_scope_v1 f
 left join public.sources s on s.project_id=f.project_id and s.id=case when f.record_type='SOURCE' then f.record_id else coalesce(f.source_id,case when cardinality(f.source_ids)=1 then f.source_ids[1] end) end
 left join public.source_annotations a on a.project_id=f.project_id and f.record_type='ANNOTATION' and a.id=f.record_id
 left join public.source_claims c on c.project_id=f.project_id and f.record_type='SOURCE_CLAIM' and c.id=f.record_id
 where f.record_type not in ('INDICATOR','MITRE','TIMELINE_EVENT','EVIDENCE')
 union all
 select project_id,'EVIDENCE',id,title,description,updated_at,jsonb_build_object('type',type),'EVIDENCE',id from public.evidence
 union all
 select project_id,'INDICATOR',id,value,analyst_rationale,updated_at,
 jsonb_build_object('type',type,'confidence',confidence,'status',status,'verification',status,'origin',source,
 'first',first_seen,'last',last_seen,'relevance',current_relevance,'roles',tags),'INDICATOR',id from public.indicators
 union all
 select t.project_id,'MITRE',t.id,t.technique_id||' · '||t.technique_name,t.description,t.updated_at,
 jsonb_build_object('tactic',t.tactic,'technique',t.technique_id,'status',rev.assessment_status,
 'behavior',rev.assessment_context,'origin',rev.assessment_scope,'rationale',rev.assessment_rationale,
 'release',rev.catalog_release_id,'review',rev.id,'revision',rev.revision,'evidence',rev.supporting_reference_ids,
 'campaigns',(select jsonb_agg(c.name order by c.name) from public.campaign_mitre_techniques l
 join public.campaigns c on c.project_id=l.project_id and c.id=l.campaign_id where l.project_id=t.project_id and l.mitre_technique_id=t.id)),
 'MITRE',t.id from public.mitre_techniques t left join lateral
 (select * from public.technique_behavior_assessment_reviews v where v.project_id=t.project_id and v.mitre_technique_id=t.id order by v.reviewed_at desc,v.id limit 1) rev on true
 union all
 select j.project_id,'JUDGMENT',j.id,j.title,j.data->>'statement',j.saved_at,
 j.data||jsonb_build_object('target',j.judgment_id,'revision',j.revision,'confidence',j.confidence,'status',j.status,
 'basisHash',j.basis_hash),'JUDGMENT',j.judgment_id from public.structured_judgment_revisions j
 union all
 select project_id,'QUESTION',id,question,null,updated_at,jsonb_build_object('status',status),'QUESTION',id from public.investigation_questions
 union all
 select project_id,'HYPOTHESIS',id,title,proposition,authored_at,jsonb_build_object('status',status,'revision',revision,'target',hypothesis_id,'rationale',rationale),'HYPOTHESIS',hypothesis_id from public.analytic_hypothesis_current_v1
 union all
 select project_id,'SESSION',id,title,question,updated_at,jsonb_build_object('session',id,'method',method,'revision',revision,'status',status),'SESSION',id from public.structured_analysis_sessions
 union all
 select e.project_id,e.kind::text,e.id,coalesce(e.data->>'title',e.data->>'dimension',e.data->>'statement',e.kind::text),
 coalesce(e.data->>'statement',e.data->>'rationale',e.data->>'description'),e.updated_at,
 e.data||jsonb_build_object('session',s.id,'method',s.method,'sessionRevision',s.revision,'revision',e.revision,'sessionTitle',s.title),
 e.kind::text,e.id from public.structured_analysis_entries e join public.structured_analysis_sessions s on s.project_id=e.project_id and s.id=e.session_id
 where not e.archived and e.kind not in ('MATERIAL','RELATION')
 union all
 select f.project_id,'FROZEN',f.id,f.output_type,s.title,f.created_at,
 jsonb_build_object('target',f.session_id,'session',f.session_id,'method',s.method,'revision',f.source_revision,
 'packet',f.payload,'selection',f.selection,'fingerprint',f.content_fingerprint),'SESSION',f.session_id
 from public.structured_frozen_outputs f join public.structured_analysis_sessions s on s.project_id=f.project_id and s.id=f.session_id where f.source_kind='SESSION'
 union all
 select project_id,'TIMELINE_EVENT',id,event_name,description,updated_at,
 jsonb_build_object('date',event_date,'precision',time_precision,'label',time_label,'confidence',confidence,'status',assessment_status,'phase',activity_phase,'basis',basis),'TIMELINE_EVENT',id from public.timeline_events
 union all
 select e.project_id,'CANVAS_EDGE',e.id,c.name,e.rationale,e.created_at,jsonb_build_object('canvas',c.id,'revision',c.revision,'relation',e.relation_type,
 'fromId',a.id,'toId',b.id,'from',left(a.content::text,300),'to',left(b.content::text,300),'fromType',a.kind,'toType',b.kind),
 'CANVAS_EDGE',e.id from public.analysis_canvas_edges e join public.analysis_canvases c on c.project_id=e.project_id and c.id=e.canvas_id
 join public.analysis_canvas_items a on a.project_id=e.project_id and a.canvas_id=c.id and a.id=e.source_id
 join public.analysis_canvas_items b on b.project_id=e.project_id and b.canvas_id=c.id and b.id=e.target_id
 union all
 select project_id,'GRAPH_EDGE',id,relationship_type::text,description,updated_at,
 jsonb_build_object('fromId',source_id,'fromType',source_type,'toId',target_id,'toType',target_type,'relation',relationship_type),'GRAPH_EDGE',id from public.entity_relationships
)
select x.project_id,x.kind,x.id,x.title,x.summary,x.stamp,x.details,
 f.direct_requirement_ids direct_ids,f.inherited_requirement_ids inherited_ids,f.all_requirement_ids all_ids,
 f.source_ids,md5(jsonb_build_array(x.title,x.summary,x.details)::text) token
from items x left join public.fusion_inventory_requirement_scope_v1 f on f.project_id=x.project_id and f.record_type::text=x.scope_type and f.record_id=x.scope_id
where public.project_is_owned(x.project_id);
revoke all on public.report_materials_v1 from public,anon;
grant select on public.report_materials_v1 to authenticated;

create table public.report_production (
 project_id uuid not null,report_id uuid primary key, revision bigint not null default 0,
 pins jsonb not null default '{}' check(jsonb_typeof(pins)='object' and octet_length(pins::text)<=4194304),
 metadata jsonb not null default '{}' check(jsonb_typeof(metadata)='object' and octet_length(metadata::text)<=32768),
 figures jsonb not null default '[]' check(jsonb_typeof(figures)='array' and octet_length(figures::text)<=4194304),
 foreign key(project_id,report_id) references public.reports(project_id,id) on delete cascade
);
create table public.report_version_production (
 project_id uuid not null,report_id uuid not null,version_id uuid primary key,
 pins jsonb not null,metadata jsonb not null,figures jsonb not null,
 foreign key(project_id,report_id,version_id) references public.report_versions(project_id,report_id,id)
);
create index report_version_production_scope on public.report_version_production(project_id,report_id);
do $$ declare t text; begin
 foreach t in array array['report_production','report_version_production'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy owned_read on public.%I for select to authenticated using(public.project_is_owned(project_id))',t);
 end loop;
end $$;
create trigger immutable_production before update or delete on public.report_version_production for each row execute function public.guard_version_reference();
create function public.capture_report_production_v1() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.report_version_production select project_id,report_id,new.id,pins,metadata,figures from public.report_production
 where project_id=new.project_id and report_id=new.report_id;
 return new;
end $$;
revoke all on function public.capture_report_production_v1() from public,anon,authenticated,service_role;
create trigger production_capture after insert on public.report_versions for each row execute function public.capture_report_production_v1();

-- The report lock precedes every change, including the version trigger from Phase 1.
create function public.transfer_report_material_v1(p uuid,r uuid,d bigint,g bigint,n bigint,
 selection jsonb,document jsonb,link_items boolean,attributes jsonb default null,images jsonb default null,remove_key text default null)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare
 a public.report_production; x record; item jsonb; k text; counter bigint:=g; next_d bigint:=d;
begin
 perform public.lock_report_basis_v1(p,r,d,g);
 if not exists(select from public.reports where project_id=p and id=r and author_id=auth.uid())
 or jsonb_typeof(selection) is distinct from 'array' or jsonb_array_length(selection)>25
 or octet_length(selection::text)>16384 or link_items is null
 then raise exception 'invalid_transfer' using errcode='22023';end if;
 insert into public.report_production(project_id,report_id) values(p,r) on conflict do nothing;
 select * into strict a from public.report_production where project_id=p and report_id=r for update;
 if n is distinct from a.revision then raise exception 'production_changed' using errcode='40001';end if;
 if remove_key is not null then a.pins:=a.pins-remove_key;end if;
 for item in select value from jsonb_array_elements(selection) loop
   select * into x from public.report_materials_v1 where project_id=p and kind=item->>'kind' and id=(item->>'id')::uuid;
   if not found or x.token is distinct from item->>'token' then raise exception 'material_changed' using errcode='40001';end if;
   if link_items then
     k:=x.kind||':'||x.id;
     if x.kind in ('JUDGMENT','FROZEN') then
       perform public.change_report_basis_v1(p,r,d,counter,case when x.kind='FROZEN' then 'SESSION' else 'JUDGMENT' end,
         (x.details->>'target')::uuid,x.id,'CONTEXT');
     elsif x.kind in ('SOURCE','INDICATOR','EVIDENCE','MITRE','TIMELINE_EVENT') then
       insert into public.report_references(project_id,report_id,reference_type,source_id,indicator_id,evidence_id,mitre_technique_id,timeline_event_id,created_by)
       values(p,r,(case when x.kind='MITRE' then 'MITRE_TECHNIQUE' else x.kind end)::public.report_reference_type,
        case when x.kind='SOURCE' then x.id end,case when x.kind='INDICATOR' then x.id end,
        case when x.kind='EVIDENCE' then x.id end,case when x.kind='MITRE' then x.id end,
        case when x.kind='TIMELINE_EVENT' then x.id end,auth.uid()) on conflict do nothing;
     end if;
     select coalesce((select generation from public.report_reference_state where report_id=r),0) into counter;
     if a.pins ? k and a.pins->k->>'token' is distinct from x.token then
       raise exception 'review_existing_pin' using errcode='40001';
     end if;
     a.pins:=jsonb_set(a.pins,array[k],to_jsonb(x)-'project_id');
     if octet_length(a.pins::text)>4194304 then raise exception 'pin_limit' using errcode='22023';end if;
   end if;
 end loop;
 if document is not null then
   if document->>'type' is distinct from 'doc' or jsonb_typeof(document->'content') is distinct from 'array'
    or octet_length(document::text)>300000 then raise exception 'invalid_document' using errcode='22023';end if;
   update public.reports set content=document,draft_revision=d+1 where project_id=p and id=r returning draft_revision into strict next_d;
 end if;
 update public.report_production set revision=n+1,pins=a.pins,metadata=coalesce(attributes,a.metadata),figures=coalesce(images,a.figures)
 where project_id=p and report_id=r;
 -- Invalidate previously reviewed basis tokens even for metadata-only edits.
 insert into public.report_reference_state(project_id,report_id,generation) values(p,r,1)
 on conflict(report_id) do update set generation=public.report_reference_state.generation+1 returning generation into counter;
 return jsonb_build_object('revision',n+1,'draft',next_d,'generation',counter);
end $$;
revoke all on function public.transfer_report_material_v1(uuid,uuid,bigint,bigint,bigint,jsonb,jsonb,boolean,jsonb,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.transfer_report_material_v1(uuid,uuid,bigint,bigint,bigint,jsonb,jsonb,boolean,jsonb,jsonb,text) to authenticated;
