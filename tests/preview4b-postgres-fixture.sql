-- Synthetic PREVIEW-4B fixture; safe in an isolated database only.
insert into auth.users(id) values ('b1000000-0000-4000-8000-000000000001'),('b1000000-0000-4000-8000-000000000002');
insert into public.projects(id,owner_id,name,research_type,priority) values
 ('b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','Preview4B one','CTI','MEDIUM'),
 ('b2000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','Preview4B two','CTI','MEDIUM');
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Synthetic report','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001'),
 ('b3000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','Private other report','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000002');
insert into public.source_assets(id,project_id,source_id,asset_role,state,original_filename,mime_type,size_bytes,sha256,storage_path,created_by,ready_at) values
 ('b4000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','ORIGINAL','READY','source.pdf','application/pdf',100,repeat('a',64),'fixture/preview4b/a.pdf','b1000000-0000-4000-8000-000000000001',now()),
 ('b4000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000002','ORIGINAL','READY','other.pdf','application/pdf',100,repeat('b',64),'fixture/preview4b/b.pdf','b1000000-0000-4000-8000-000000000002',now());
insert into public.source_annotations(id,project_id,source_id,asset_id,annotation_type,page_number,rects,selected_text,geometry_version,anchor_kind,created_by)
select ('b5000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 'b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000001',
 'HIGHLIGHT',n,'[]',case when n=1 then 'PowerShell is mentioned.' else 'Synthetic passage '||n end,
 case when n=4 then 1 else 2 end,
 (case when n=4 then 'LEGACY_SCREEN' else 'TEXT' end)::public.source_annotation_anchor_kind,
 'b1000000-0000-4000-8000-000000000001' from generate_series(1,30)n;
insert into public.source_annotations(id,project_id,source_id,asset_id,annotation_type,page_number,rects,selected_text,geometry_version,anchor_kind,created_by)
values ('b5000000-0000-4000-8000-000000000099','b2000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000002','b4000000-0000-4000-8000-000000000002','HIGHLIGHT',1,'[]','Private passage',2,'TEXT','b1000000-0000-4000-8000-000000000002');
insert into public.source_annotation_fragments(project_id,source_id,asset_id,annotation_id,page_number,anchor_kind,quads,selected_text,page_width,page_height,created_by)
select project_id,source_id,asset_id,id,page_number,'TEXT','[[0,0,1,1]]',selected_text,100,100,created_by from public.source_annotations where anchor_kind='TEXT' and project_id in ('b2000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000002');
insert into public.mitre_techniques(id,project_id,technique_id,technique_name,tactic,description) values
 ('b6000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','T9999','Historical custom name','Historical','Preserve analyst notes'),
 ('b6000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000001','T1078','Analyst-authored name','Legacy selected tactic','Preserve existing notes');
insert into public.source_annotation_outputs(project_id,source_annotation_id,output_type,output_action,mapping_origin,target_label,raw_value,normalized_value,mitre_technique_id,created_by)
values ('b2000000-0000-4000-8000-000000000001','b5000000-0000-4000-8000-000000000004','MITRE_TECHNIQUE','LINKED','ANALYST_MAPPED','Legacy mapping','Synthetic passage 4','T9999','b6000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001');
