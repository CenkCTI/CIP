-- Independent synthetic scenario; all mutations use the canonical RPC.
insert into public.sources(id,project_id,title,source_type,created_by) values
 ('c3320000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','Night Owl network source','TECHNICAL_REPORT','b1000000-0000-4000-8000-000000000001');
insert into public.indicators(id,project_id,value,type) values
 ('c3321000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','network-night-owl.example.invalid','DOMAIN');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; s uuid; s2 uuid; a uuid;b uuid;c uuid;other uuid;mi uuid;ms uuid;th uuid;gp uuid;ma uuid;mb uuid;mc uuid;rel uuid;branch uuid;cand uuid;req uuid;rv integer:=1;rep boolean; meta jsonb;ev jsonb;ft jsonb;common jsonb;rd jsonb;md jsonb;h jsonb;
begin
 meta:='{"method":"DM","title":"PREVIEW33C Night Owl network","question":"Which relationships are supported?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}';
 ev:='{"title":"Initial event","status":"DRAFT","confidence":null,"rationale":"","supporting":[],"contradicting":[],"gaps":[],"from":null,"through":null,"phase":"UNKNOWN","result":"UNKNOWN","direction":"","methodology":"","resources":"","technology":"","socioPolitical":"","limitations":""}';
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
 select entry_id,revision into a,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));
 select entry_id,revision into b,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev||'{"title":"Branch B"}'::jsonb));
 select entry_id,revision into c,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev||'{"title":"Branch C"}'::jsonb));
 select entry_id,revision into mi,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3321000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
 select entry_id,revision into ms,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3320000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 ft:=jsonb_build_object('title','Observed shared domain','eventId',a,'corner','INFRASTRUCTURE','assessment','OBSERVED','confidence','LOW','rationale','Report associates the domain with the event.','supporting',jsonb_build_array(ms),'contradicting','[]'::jsonb,'gaps','[]'::jsonb,'canonicalId',mi,'hypothesisId',null,'firstSeen',null,'lastSeen',null,'notes','No attribution.');
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft));
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('eventId',b)));
 assert (select count(*) from public.structured_diamond_pivot_inventory_v1 where project_id=p and canonical_record_id='c3321000-0000-4000-8000-000000000001')=2;
 common:=jsonb_build_object('title','Network assessment','confidence',null,'rationale','Analyst records explicit assessment.','supporting','[]'::jsonb,'contradicting','[]'::jsonb,'gaps','[]'::jsonb);
 rd:=common||jsonb_build_object('fromEventId',a,'toEventId',b,'type','POSSIBLY_RELATED','source','SHARED_MATERIAL','anchorId',ms,'decision','PENDING','threadId',null);
 req:=gen_random_uuid(); select entry_id,revision into cand,rv from public.structured_save_v1(p,s,rv,req,jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd));
 select replayed into rep from public.structured_save_v1(p,s,rv-1,req,jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd));assert rep;
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','entryId',cand,'kind','DM_RELATION','data',rd||'{"decision":"REJECTED","rationale":"Same report is not independent corroboration."}'::jsonb));
 assert (select data->>'decision' from public.structured_analysis_entries where id=cand)='REJECTED';
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('fromEventId',b,'toEventId',a)));raise exception 'duplicate rejected candidate accepted';exception when unique_violation then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('toEventId',c)));raise exception 'fabricated shared evidence accepted';exception when invalid_parameter_value then null;end;
 -- Feedback is a real collection requirement linked to the saved decision.
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','FEEDBACK','data',jsonb_build_object('type','COLLECTION_REQUIREMENT','recordId',null,'description','Collect independent evidence for correlation','reason','The shared source is insufficient.','originId',cand,'gapId',null)));
 assert exists(select 1 from public.structured_analysis_entries where session_id=s and kind='FEEDBACK' and data->>'originId'=cand::text);
 rd:=common||jsonb_build_object('fromEventId',a,'toEventId',b,'type','SHARES_INFRASTRUCTURE','source','EXACT_MATCH','anchorId',mi,'decision','PENDING','threadId',null);
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('toEventId',c)));raise exception 'invented exact match accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||'{"decision":"ACCEPTED"}'::jsonb));raise exception 'unsupported acceptance';exception when invalid_parameter_value then null;end;
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('decision','ACCEPTED','confidence','LOW','supporting',jsonb_build_array(ms))));
 select entry_id,revision into th,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_THREAD','data',common||'{"title":"Alternative branches","question":"Which event followed the first?","criteria":"Analyst records supported directed edges."}'::jsonb));
 select entry_id,revision into gp,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_GROUP','data',common||'{"title":"Shared infrastructure group","question":"Which events share infrastructure?","criteria":"Include exact shared domain references."}'::jsonb));
 md:=common||jsonb_build_object('containerId',th,'eventId',a,'state','INCLUDED','order',0);
 select entry_id,revision into ma,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_MEMBERSHIP','data',md));
 select entry_id,revision into mb,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_MEMBERSHIP','data',md||jsonb_build_object('eventId',b,'order',1)));
 select entry_id,revision into mc,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_MEMBERSHIP','data',md||jsonb_build_object('eventId',c,'order',1)));
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_MEMBERSHIP','data',md||jsonb_build_object('containerId',gp,'eventId',a)));
 select revision into rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_MEMBERSHIP','data',md||jsonb_build_object('containerId',gp,'eventId',c,'state','EXCLUDED','rationale','No canonical domain recorded for branch C.')));
 rd:=common||jsonb_build_object('fromEventId',a,'toEventId',b,'type','PRECEDES','source','MANUAL','anchorId',null,'decision','ACCEPTED','threadId',th,'confidence','LOW','supporting',jsonb_build_array(ms));
 select entry_id,revision into rel,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd));
 select entry_id,revision into branch,rv from public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('toEventId',c,'type','ENABLES')));
 assert (select count(*) from public.structured_analysis_entries where session_id=s and kind='DM_RELATION' and data->>'threadId'=th::text and data->>'decision'='ACCEPTED')=2;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('fromEventId',b,'toEventId',a)));raise exception 'cycle accepted';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','DM_MEMBERSHIP','entryId',mb));raise exception 'orphan thread edge';exception when invalid_parameter_value then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','DM_THREAD','entryId',th));raise exception 'orphan thread';exception when invalid_parameter_value then null;end;
 select session_id into s2 from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"title":"PREVIEW33C other session"}'::jsonb));
 select entry_id into other from public.structured_save_v1(p,s2,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data',ev));
 declare mi2 uuid; ms2 uuid; begin
 select entry_id into mi2 from public.structured_save_v1(p,s2,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','INDICATOR','recordId','c3321000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
 select entry_id into ms2 from public.structured_save_v1(p,s2,3,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId','c3320000-0000-4000-8000-000000000001','role','SUPPORTING','reason','')));
 perform public.structured_save_v1(p,s2,4,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_FEATURE','data',ft||jsonb_build_object('eventId',other,'supporting',jsonb_build_array(ms2),'canonicalId',mi2)));
 end;
 assert (select count(*) from public.structured_diamond_pivot_inventory_v1 where project_id=p and canonical_record_id='c3321000-0000-4000-8000-000000000001')=3;
 assert (select count(*) from public.structured_diamond_pivot_inventory_v1 where project_id=p and canonical_record_id='c3321000-0000-4000-8000-000000000001' and session_id<>s)=1;
 assert (select jsonb_array_length(data->'witnessPins') from public.structured_analysis_entries where id=cand)=2;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_RELATION','data',rd||jsonb_build_object('toEventId',other)));raise exception 'foreign session relation accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_save_v1(p,s,rv,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_MEMBERSHIP','data',md||jsonb_build_object('eventId',other)));raise exception 'foreign membership accepted';exception when insufficient_privilege then null;end;
 begin perform public.structured_diamond_network_entry_v1(p,s,'DM','DM_RELATION',rd,null);raise exception 'direct helper accepted';exception when insufficient_privilege then null;end;
 h:=public.structured_history_read_v1(p,'SESSION',s,rv);
 assert exists(select 1 from jsonb_array_elements(h->'entries') e where e->>'id'=cand::text and e->'data'->>'decision'='REJECTED');
 assert not exists(select 1 from public.structured_analysis_entries where session_id=s and kind='DM_FEATURE' and data->>'corner'='ADVERSARY');
 assert (select revision from public.structured_analysis_sessions where id=s)=rv;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33C%');
 assert not exists(select 1 from public.structured_diamond_pivot_inventory_v1 where project_id='b2000000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.structured_analysis_entries where kind in ('DM_RELATION','DM_THREAD','DM_GROUP','DM_MEMBERSHIP'));
end $$;
reset role;
