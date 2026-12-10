-- Renderer v2 is an additional authorized frozen artifact, never a rewrite of v1.
create temp table preview33g_fixture(s uuid,r integer,token text,packet jsonb,original jsonb,selection jsonb);
grant all on preview33g_fixture to authenticated,service_role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $fixture$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; a uuid:='b1000000-0000-4000-8000-000000000001'; s uuid; e uuid; b jsonb; d jsonb; m text; layout text;
begin
 foreach m in array array['DM','CKC','POP'] loop
  layout:=case m when 'DM' then 'DIAMOND' when 'CKC' then 'CHAIN' else 'PYRAMID' end;
  select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',jsonb_build_object('method',m,'title','PREVIEW33G saved output '||m,'question','What does this saved revision establish?','questionId',null,'objective','','scope','Synthetic scope','limitations','Synthetic only','status','DRAFT','reviewOn',null)));
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','EVIDENCE','recordId','c3350000-0000-4000-8000-000000000001','role','CONTEXT','reason','')));
  b:=public.structured_history_read_v1(p,'SESSION',s,2);
  d:=jsonb_build_object('contract','citem.analytical-output.v1','captureMode','FROZEN','schemaVersion',1,'rendererVersion',2,'layout',layout,'population',1,'outputId',gen_random_uuid(),'createdAt',clock_timestamp(),'type','Synthetic model diagram','source',jsonb_build_object('method',m,'revision',2),'rows',jsonb_build_array(jsonb_build_object('title','Original saved model assessment')));
  insert into preview33g_fixture values(s,2,b->>'token',d,b,jsonb_build_object('included',jsonb_build_array(jsonb_build_object('ref','R0001','key',e)),'excluded','[]'::jsonb));
  begin perform public.structured_frozen_commit_v1(p,a,'SESSION',s,2,b->>'token',d,'{}');raise exception 'direct authenticated commit allowed';exception when insufficient_privilege then null;end;
 end loop;
end $fixture$;
reset role;
set role service_role;
do $commit$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; a uuid:='b1000000-0000-4000-8000-000000000001'; f record; o uuid;
begin
 for f in select * from preview33g_fixture loop
  o:=public.structured_frozen_commit_v1(p,a,'SESSION',f.s,f.r,f.token,f.packet,f.selection);
  assert public.structured_frozen_commit_v1(p,a,'SESSION',f.s,f.r,f.token,f.packet,f.selection)=o;
  begin perform public.structured_frozen_commit_v1(p,a,'SESSION',f.s,f.r,f.token,f.packet||'{"rendererVersion":99}',f.selection);raise exception 'unsupported renderer accepted';exception when invalid_parameter_value then null;end;
  begin perform public.structured_frozen_commit_v1(p,a,'SESSION',f.s,f.r,f.token,f.packet-'rendererVersion',f.selection);raise exception 'legacy renderer accepted for v2 diagram';exception when invalid_parameter_value then null;end;
 end loop;
end $commit$;
reset role;
set role authenticated;
do $verify$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; f record; m jsonb;
begin
 for f in select * from preview33g_fixture loop
  assert exists(select 1 from public.structured_frozen_outputs where id=(f.packet->>'outputId')::uuid and renderer_version=2 and payload=f.packet);
  m:=f.original->'session';
  perform public.structured_save_v1(p,f.s,2,gen_random_uuid(),jsonb_build_object('op','METADATA','data',jsonb_build_object('method',m->>'method','title','Later changed session','question',m->>'question','questionId',null,'objective','','scope','Synthetic scope','limitations','Synthetic only','status','DRAFT','reviewOn',null)));
  assert public.structured_history_read_v1(p,'SESSION',f.s,2)=f.original;
  assert exists(select 1 from public.structured_frozen_outputs where id=(f.packet->>'outputId')::uuid and payload=f.packet and content_fingerprint=encode(sha256(convert_to(f.packet::text,'UTF8')),'hex'));
 end loop;
 assert exists(select 1 from public.structured_frozen_outputs where renderer_version=1);
end $verify$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $isolation$ begin assert not exists(select 1 from public.structured_frozen_outputs where renderer_version=2);end $isolation$;
reset role;
