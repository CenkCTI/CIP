-- Review decisions bind to immutable version content. Apply after Preview 5 production.
create table public.report_quality_reviews (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null,report_id uuid not null,version_id uuid not null,
 sequence bigint generated always as identity,
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 decision text not null check(decision in ('APPROVE','REQUEST_CHANGES')),
 rationale text not null check(char_length(trim(rationale)) between 1 and 2000),
 accepted text[] not null default '{}', reviewer uuid not null, reviewed_at timestamptz not null default clock_timestamp(),
 foreign key(project_id,report_id,version_id) references public.report_versions(project_id,report_id,id)
);
create index report_quality_review_version on public.report_quality_reviews(project_id,report_id,version_id,sequence desc);
alter table public.report_quality_reviews enable row level security;
revoke all on public.report_quality_reviews from public,anon,authenticated,service_role;
grant select on public.report_quality_reviews to authenticated;
create policy review_owner on public.report_quality_reviews for select to authenticated using(public.project_is_owned(project_id));
create trigger review_immutable before update or delete on public.report_quality_reviews
 for each row execute function public.guard_version_reference();

create function public.report_quality_internal_v1(p uuid,r uuid,v uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ver jsonb; prod jsonb; prov jsonb; refs jsonb; findings jsonb:='[]'; hash text;
 m jsonb; item record; latest integer; idx jsonb; textbody text; last_review jsonb;
begin
 if auth.uid() is null or not exists(select from public.projects where id=p and owner_id=auth.uid())
 then raise exception 'not_authorized' using errcode='42501';end if;
 select to_jsonb(x) into ver from public.report_versions x where x.project_id=p and x.report_id=r and x.id=v;
 if ver is null then raise exception 'version_unavailable' using errcode='42501';end if;
 select to_jsonb(x) into prod from public.report_version_production x where x.project_id=p and x.report_id=r and x.version_id=v;
 select to_jsonb(x) into prov from public.report_version_provenance x where x.project_id=p and x.report_id=r and x.version_id=v;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.id),'[]') into refs from public.report_version_references x
 where x.project_id=p and x.report_id=r and x.report_version_id=v;
 if prov is null or jsonb_typeof(ver->'content_snapshot') is distinct from 'object'
    or ver->'content_snapshot'->>'type' is distinct from 'doc'
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','snapshot','severity','BLOCK','category','Integrity','message','Version snapshot is incomplete. Create a new version.'));end if;
 m:=coalesce(prod->'metadata','{}');
 if coalesce(trim(ver->>'confidence_snapshot'),'')='' or coalesce(trim(m->>'Confidence rationale'),'')=''
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','confidence','severity','REVIEW','category','Assessment','message','Confidence rationale is missing.'));end if;
 if coalesce(m->>'TLP','')='' or coalesce(m->>'Language','')='' or coalesce(m->>'Identifier','')=''
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','metadata','severity','REVIEW','category','Metadata','message','Confirm product identifier, language and handling marking.'));end if;
 if jsonb_array_length(refs)=0 and coalesce(prov->'bindings','[]')='[]' and coalesce(prod->'pins','{}')='{}'
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','references','severity','REVIEW','category','Provenance','message','No captured analytical references.'));end if;
 for item in select key,value from jsonb_each(coalesce(prod->'pins','{}')) loop
  if item.value->>'kind'='INDICATOR' and coalesce(item.value->'details'->>'verification','') not in ('VERIFIED','CONFIRMED')
  then findings:=findings||jsonb_build_array(jsonb_build_object('id','indicator:'||item.key,'severity','REVIEW','category','Indicators','message','Unverified indicator: '||coalesce(item.value->>'title','Unknown')));end if;
  if item.value->>'kind' in ('SOURCE','SOURCE_CLAIM','ANNOTATION') and coalesce(item.value->'details'->>'verification','') not in ('VERIFIED','CONFIRMED')
  then findings:=findings||jsonb_build_array(jsonb_build_object('id','source:'||item.key,'severity','REVIEW','category','Sources','message','Source material requires verification: '||coalesce(item.value->>'title','Unknown')));end if;
  if item.value->>'kind'='FROZEN' then
   select revision into latest from public.structured_analysis_sessions
   where project_id=p and id=(item.value->'details'->>'target')::uuid;
   if latest is null or latest>coalesce((item.value->'details'->>'revision')::int,0) then
    findings:=findings||jsonb_build_array(jsonb_build_object('id','session:'||item.key,'severity','REVIEW','category','Freshness','message','A frozen session has changed or is unavailable.'));
   end if;
  end if;
  if item.value->>'kind'='INFORMATION_GAP'
  then findings:=findings||jsonb_build_array(jsonb_build_object('id','gap:'||item.key,'severity','ADVISORY','category','Gaps','message','Open information gap retained.'));end if;
 end loop;
 for item in select value from jsonb_array_elements(coalesce(prov->'bindings','[]')) loop
  if item.value->'snapshot'->>'kind'='JUDGMENT' then
   select max(revision) into latest from public.structured_judgment_revisions
   where project_id=p and judgment_id=(item.value->>'judgment_id')::uuid;
   if latest is null or latest>(item.value->'snapshot'->>'revision')::int then
    findings:=findings||jsonb_build_array(jsonb_build_object('id','stale:'||(item.value->>'id'),'severity','REVIEW','category','Freshness','message','A newer or unavailable judgment needs review.'));end if;
   if coalesce(item.value->'snapshot'->>'status','')<>'REVIEWED' then
    findings:=findings||jsonb_build_array(jsonb_build_object('id','judgment:'||(item.value->>'id'),'severity','REVIEW','category','Assessment','message','Judgment was not reviewed at capture.'));end if;
  end if;
 end loop;
 textbody:=coalesce(ver->'content_snapshot','{}')::text;
 if textbody ~* '(https?://|/storage/v1/|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','disclosure','severity','REVIEW','category','Export','message','Check links and internal identifiers before external sharing.'));end if;
 if coalesce(m->>'citationIndex','')='' then
 findings:=findings||jsonb_build_array(jsonb_build_object('id','citations','severity','ADVISORY','category','Bibliography','message','No generated citation index.'));end if;
 if jsonb_typeof(prod->'figures')='array' and exists(select from jsonb_array_elements(prod->'figures') f where
  coalesce(trim(f->>'alt'),'')='' or coalesce(trim(f->>'caption'),'')='' or coalesce(trim(f->>'source'),'')='')
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','figures','severity','BLOCK','category','Figures','message','Figure descriptions are incomplete.'));end if;
 -- Citation markers use bold and italic text. Validate their stored index and pinned sources.
 begin
  idx:=coalesce(nullif(m->>'citationIndex',''),'[]')::jsonb;
  if jsonb_typeof(idx) is distinct from 'array' then raise exception 'invalid_index';end if;
  for item in select value from jsonb_array_elements(idx) loop
   if jsonb_typeof(item.value->'records') is distinct from 'array'
    or jsonb_array_length(item.value->'records')=0
    or exists(select from jsonb_array_elements_text(item.value->'records') k where not coalesce(prod->'pins','{}') ? k)
   then raise exception 'invalid_index';end if;
  end loop;
 exception when others then
  findings:=findings||jsonb_build_array(jsonb_build_object('id','citation_integrity','severity','BLOCK','category','Bibliography','message','Citation index is invalid or references missing snapshots.'));
 end;
 if exists(select from jsonb_path_query(ver->'content_snapshot','$.**.text') t
   where t#>>'{}' ~* '(javascript:|data:text/html|https?://[^ /]+@)')
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','unsafe_link','severity','BLOCK','category','Security','message','Unsafe link text detected.'));end if;
 if exists(select from jsonb_path_query(ver->'content_snapshot','$.**.attrs.href') t
   where t#>>'{}' !~* '^https?://[^/@[:space:]]+')
 then findings:=findings||jsonb_build_array(jsonb_build_object('id','unsafe_href','severity','BLOCK','category','Security','message','Invalid hyperlink target.'));end if;
 hash:=encode(sha256(convert_to(jsonb_build_object('version',ver-array['version_status','published_at','superseded_at'],
  'findings',findings,'production',prod,'provenance',prov,'references',refs,'policy',1)::text,'UTF8')),'hex');
 select to_jsonb(x) into last_review from public.report_quality_reviews x where x.project_id=p and x.report_id=r and x.version_id=v order by sequence desc limit 1;
 return jsonb_build_object('fingerprint',hash,'findings',findings,'review',last_review,'status',ver->>'version_status');
end $$;
revoke all on function public.report_quality_internal_v1(uuid,uuid,uuid) from public,anon,authenticated,service_role;

create function public.read_report_quality_v1(p uuid,r uuid,v uuid) returns jsonb
language sql security definer set search_path='' as $$select public.report_quality_internal_v1(p,r,v)$$;
revoke all on function public.read_report_quality_v1(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.read_report_quality_v1(uuid,uuid,uuid) to authenticated;

create function public.review_report_version_v1(p uuid,r uuid,v uuid,expected text,decision text,accepted_ids text[],reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q jsonb; required text[]; actual text[];
begin
 perform 1 from public.reports x join public.projects y on y.id=x.project_id
 where x.project_id=p and x.id=r and y.owner_id=auth.uid() and x.lifecycle_status<>'ARCHIVED' for update of x;
 if not found then raise exception 'not_authorized' using errcode='42501';end if;
 q:=public.report_quality_internal_v1(p,r,v);
 if q->>'fingerprint' is distinct from expected or q->>'status' is distinct from 'SAVED'
 then raise exception 'review_changed' using errcode='40001';end if;
 if decision is null or decision not in ('APPROVE','REQUEST_CHANGES') or reason is null or char_length(trim(reason)) not between 1 and 2000
 then raise exception 'invalid_review' using errcode='22023';end if;
 if decision='APPROVE' then
  if exists(select from jsonb_array_elements(q->'findings') f where f->>'severity'='BLOCK')
  then raise exception 'blocking_findings' using errcode='22023';end if;
  select coalesce(array_agg(f->>'id' order by f->>'id'),'{}') into required from jsonb_array_elements(q->'findings') f where f->>'severity'='REVIEW';
  select coalesce(array_agg(distinct x order by x),'{}') into actual from unnest(accepted_ids) x;
  if required is distinct from actual then raise exception 'review_acknowledgements_changed' using errcode='40001';end if;
 end if;
 insert into public.report_quality_reviews(project_id,report_id,version_id,fingerprint,decision,rationale,accepted,reviewer)
 values(p,r,v,expected,decision,trim(reason),coalesce(accepted_ids,'{}'),auth.uid());
 return public.report_quality_internal_v1(p,r,v);
end $$;
revoke all on function public.review_report_version_v1(uuid,uuid,uuid,text,text,text[],text) from public,anon,authenticated,service_role;
grant execute on function public.review_report_version_v1(uuid,uuid,uuid,text,text,text[],text) to authenticated;

-- The old direct endpoint must not bypass the review gate.
revoke execute on function public.publish_report_version(uuid,uuid,uuid) from public,anon,authenticated,service_role;
create function public.publish_reviewed_report_v1(p uuid,r uuid,v uuid,expected text) returns public.report_versions
language plpgsql security definer set search_path='' as $$
declare q jsonb;
begin
 perform 1 from public.reports x join public.projects y on y.id=x.project_id
 where x.project_id=p and x.id=r and y.owner_id=auth.uid() and x.lifecycle_status<>'ARCHIVED' for update of x;
 if not found then raise exception 'not_authorized' using errcode='42501';end if;
 q:=public.report_quality_internal_v1(p,r,v);
 if q->>'fingerprint' is distinct from expected or q->>'status' is distinct from 'SAVED'
  or q->'review'->>'decision' is distinct from 'APPROVE'
  or q->'review'->>'fingerprint' is distinct from expected
  or exists(select from jsonb_array_elements(q->'findings') f where f->>'severity'='BLOCK')
 then raise exception 'approval_required' using errcode='42501';end if;
 return public.publish_report_version(p,r,v);
end $$;
revoke all on function public.publish_reviewed_report_v1(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.publish_reviewed_report_v1(uuid,uuid,uuid,text) to authenticated;

-- Checked creation is the only supported client path after this migration.
-- The security-definer wrapper retains permission to call the underlying RPC.
revoke execute on function public.create_report_version(uuid,uuid,text,text,text,text,text,text)
 from public,anon,authenticated,service_role;
