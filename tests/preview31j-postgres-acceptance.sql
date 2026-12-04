-- Real canonical history and immutable output store, disposable PostgreSQL only.
create temp table preview31j_fixture(k text,s uuid,r integer,token text,packet jsonb,original jsonb,selection jsonb);
grant all on preview31j_fixture to authenticated,service_role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; s uuid; e uuid; j uuid; b jsonb; d jsonb; o uuid; a uuid:='b1000000-0000-4000-8000-000000000001'; src uuid:='b3000000-0000-4000-8000-000000000001'; m text; meta jsonb;
begin
 foreach m in array array['SB','KAC'] loop
  meta:=jsonb_build_object('method',m,'title','PREVIEW31J history '||m,'question','What does the saved evidence establish?','questionId',null,'objective','','scope','Saved scope','limitations','Historical limitation','status','DRAFT','reviewOn',null);
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',src,'role','CONTEXT','reason','')));
  b:=public.structured_history_read_v1(p,'SESSION',s,2);o:=gen_random_uuid();
  assert b->'session'->>'title'=('PREVIEW31J history '||m);
  assert jsonb_array_length(b->'entries')=1 and b->'entries'->0->>'id'=e::text;
  assert b->'entries'->0->'data'->'basis'->>'id'=src::text;
  -- Privileged writer's minimal SQL envelope fixture; TS/Chromium exercise full renderer schema.
  d:=jsonb_build_object('contract','citem.analytical-output.v1','captureMode','FROZEN','schemaVersion',1,'population',1,'outputId',o,'createdAt',clock_timestamp(),'type','Historical Saved Records','source',jsonb_build_object('method',m,'revision',2),'rows',jsonb_build_array(jsonb_build_object('title','Original saved material')));
  insert into preview31j_fixture values('SESSION',s,2,b->>'token',d,b,jsonb_build_object('included',jsonb_build_array(jsonb_build_object('ref','R0001','key',e)),'excluded','[]'::jsonb));
  begin perform public.structured_frozen_commit_v1(p,a,'SESSION',s,2,b->>'token',d,jsonb_build_object('included','[]'::jsonb,'excluded','[]'::jsonb));raise exception 'direct authenticated commit allowed';exception when insufficient_privilege then null;end;
 end loop;
 select judgment_id into j from public.structured_judgment_current_v1 where project_id=p and title='PREVIEW31G reviewed synthetic judgment';
 b:=public.structured_history_read_v1(p,'JUDGMENT',j,3);
 assert b->'judgment'->>'confidence'='LOW' and jsonb_array_length(b->'basis')=6;
 d:=jsonb_build_object('contract','citem.analytical-output.v1','captureMode','FROZEN','schemaVersion',1,'population',1,'outputId',gen_random_uuid(),'createdAt',clock_timestamp(),'type','Historical Key Judgment Summary','source',jsonb_build_object('method','JUDGMENT','revision',3),'rows',jsonb_build_array(jsonb_build_object('title','Original judgment')));
 insert into preview31j_fixture values('JUDGMENT',j,3,b->>'token',d,b,jsonb_build_object('included',jsonb_build_array(jsonb_build_object('ref','R0001','key','judgment')),'excluded','[]'::jsonb));
end $test$;
reset role;
set role service_role;
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; a uuid:='b1000000-0000-4000-8000-000000000001'; f record; o uuid;
begin
 for f in select * from preview31j_fixture loop
  o:=public.structured_frozen_commit_v1(p,a,f.k,f.s,f.r,f.token,f.packet,f.selection);
  assert o=(f.packet->>'outputId')::uuid;
  assert public.structured_frozen_commit_v1(p,a,f.k,f.s,f.r,f.token,f.packet,f.selection)=o;
  begin perform public.structured_frozen_commit_v1(p,a,f.k,f.s,f.r,repeat('0',64),f.packet,f.selection);raise exception 'bad token accepted';exception when serialization_failure then null;end;
  begin perform public.structured_frozen_commit_v1(p,'b1000000-0000-4000-8000-000000000002',f.k,f.s,f.r,f.token,f.packet,f.selection);raise exception 'foreign owner accepted';exception when insufficient_privilege then null;end;
 end loop;
end $test$;
reset role;
set role authenticated;
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; f record; b jsonb; live jsonb; e uuid; o uuid;
begin
 for f in select * from preview31j_fixture loop
  o:=(f.packet->>'outputId')::uuid;
  if f.k='SESSION' then
   e:=(f.original->'entries'->0->>'id')::uuid;
   perform public.structured_save_v1(p,f.s,2,gen_random_uuid(),jsonb_build_object('op','ARCHIVE','kind','MATERIAL','entryId',e));
   live:=public.structured_history_read_v1(p,'SESSION',f.s,3);
   assert (live->'entries'->0->>'archived')::boolean;
   assert not (f.original->'entries'->0->>'archived')::boolean;
   assert (public.structured_frozen_freshness_v1(p,o)->>'historical')::boolean;
  else
   assert (public.structured_frozen_freshness_v1(p,o)->>'reviewRequired')::boolean;
  end if;
  b:=public.structured_history_read_v1(p,f.k,f.s,f.r);
  assert b=f.original;
  assert (select payload from public.structured_frozen_outputs where id=o)=f.packet;
  assert (select selection from public.structured_frozen_outputs where id=o)=f.selection;
  begin update public.structured_frozen_outputs set payload='{}' where id=o;raise exception 'direct update allowed';exception when insufficient_privilege then null;end;
  begin delete from public.structured_frozen_outputs where id=o;raise exception 'direct delete allowed';exception when insufficient_privilege then null;end;
 end loop;
end $test$;
reset role;
-- Even privileged direct updates fail the immutable trigger.
do $test$ begin
 begin update public.structured_frozen_outputs set output_type='mutated' where project_id='b2000000-0000-4000-8000-000000000001';raise exception 'immutable update allowed';exception when check_violation then null;end;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$
declare f record;
begin
 assert not exists(select 1 from public.structured_frozen_outputs where project_id='b2000000-0000-4000-8000-000000000001');
 for f in select * from preview31j_fixture loop
  begin perform public.structured_history_read_v1('b2000000-0000-4000-8000-000000000001',f.k,f.s,f.r);raise exception 'cross-owner history allowed';exception when insufficient_privilege then null;end;
  begin perform public.structured_frozen_freshness_v1('b2000000-0000-4000-8000-000000000001',(f.packet->>'outputId')::uuid);raise exception 'cross-owner freshness allowed';exception when insufficient_privilege then null;end;
 end loop;
end $test$;
reset role;
set role anon;
do $test$ begin
 begin perform count(*) from public.structured_frozen_outputs;raise exception 'anon read allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
-- On upgrade, the historical journal predates migration 101.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; s uuid;
begin
 select id into s from public.structured_analysis_sessions where project_id=p and title='PREVIEW31J preupgrade revised';
 if s is not null then
  assert public.structured_history_read_v1(p,'SESSION',s,1)->'session'->>'scope'='Original scope';
  assert public.structured_history_read_v1(p,'SESSION',s,2)->'session'->>'scope'='New scope';
  raise notice 'PREVIEW_31J_PREEXISTING_JOURNAL_ACCEPTED';
 end if;
end $test$;
reset role;

-- Project-level privacy erasure in a disposable project without unrelated baseline references.
insert into public.projects(id,owner_id,name,research_type,priority) values
 ('b2000000-0000-4000-8000-000000000031','b1000000-0000-4000-8000-000000000001','PREVIEW31J erasure fixture','CTI','MEDIUM');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000031'; s uuid; b jsonb; d jsonb;
begin
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
 '{"op":"CREATE","data":{"method":"SB","title":"Erasure synthetic history","question":"Can project erasure cascade?","questionId":null,"objective":"","scope":"","limitations":"","status":"DRAFT","reviewOn":null}}');
 b:=public.structured_history_read_v1(p,'SESSION',s,1);
 d:=jsonb_build_object('contract','citem.analytical-output.v1','captureMode','FROZEN','schemaVersion',1,'population',1,'outputId',gen_random_uuid(),'createdAt',clock_timestamp(),'type','Erasure fixture','source',jsonb_build_object('method','SB','revision',1),'rows',jsonb_build_array(jsonb_build_object('title','Original metadata')));
 insert into preview31j_fixture values('SESSION',s,1,b->>'token',d,b,jsonb_build_object('included',jsonb_build_array(jsonb_build_object('ref','R0001','key','metadata')),'excluded','[]'::jsonb));
end $test$;
reset role;
set role service_role;
do $test$
declare f record;
begin
 select * into f from preview31j_fixture where r=1;
 perform public.structured_frozen_commit_v1('b2000000-0000-4000-8000-000000000031','b1000000-0000-4000-8000-000000000001',f.k,f.s,f.r,f.token,f.packet,f.selection);
end $test$;
reset role;
delete from public.projects where id='b2000000-0000-4000-8000-000000000031';
do $test$ begin
 assert not exists(select 1 from public.structured_frozen_outputs where project_id='b2000000-0000-4000-8000-000000000031');
 assert not exists(select 1 from public.structured_analysis_revisions where project_id='b2000000-0000-4000-8000-000000000031');
end $test$;
select 'PREVIEW_31J_POSTGRES_ACCEPTED' as result;
