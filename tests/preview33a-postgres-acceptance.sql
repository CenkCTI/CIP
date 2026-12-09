-- Real RPC and owner isolation; fixture is installed in disposable PostgreSQL.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001';
 foreign_p uuid:='b2000000-0000-4000-8000-000000000002';
 src uuid:='b3000000-0000-4000-8000-000000000001';
 other_src uuid:='b3000000-0000-4000-8000-000000000002';
 m text; s uuid; e uuid; req uuid; meta jsonb; change jsonb; b jsonb; replay boolean;
begin
 foreach m in array array['SB','KAC','QIC','ACH','ISC','DM','CKC','POP'] loop
  meta:=jsonb_build_object('method',m,'title','PREVIEW33A '||m,'question','What does the evidence establish?','questionId',null,'objective','','scope','','limitations','','status','DRAFT','reviewOn',null);
  req:=gen_random_uuid(); change:=jsonb_build_object('op','CREATE','data',meta);
  select session_id into s from public.structured_save_v1(p,null,null,req,change);
  select replayed into replay from public.structured_save_v1(p,null,null,req,change);
  assert replay;
  assert exists(select 1 from public.structured_analysis_directory_v1 where id=s and method=m and revision=1);
  change:=jsonb_build_object('op','ENTRY','kind','MATERIAL','data',jsonb_build_object('type','SOURCE','recordId',src,'role','SUPPORTING','reason',''));
  select entry_id into e from public.structured_save_v1(p,s,1,gen_random_uuid(),change);
  b:=public.structured_history_read_v1(p,'SESSION',s,2);
  assert b->'session'->>'method'=m and b->'entries'->0->'data'->'basis'->>'id'=src::text;
  begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_set(change,'{data,recordId}',to_jsonb(other_src)));
   raise exception 'foreign material accepted'; exception when insufficient_privilege then null; end;
  begin perform public.structured_save_v1(p,s,1,gen_random_uuid(),change);
   raise exception 'stale revision accepted'; exception when serialization_failure then null; end;
  begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','METADATA','data',meta||'{"method":"UNKNOWN"}'::jsonb));
   raise exception 'method mutation accepted'; exception when invalid_parameter_value then null; end;
  if m in ('DM','CKC','POP') then
   begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','DM_EVENT','data','{}'::jsonb));
    raise exception 'unimplemented kind accepted'; exception when invalid_parameter_value then null; end;
   begin perform public.structured_save_v1(p,s,2,gen_random_uuid(),jsonb_build_object('op','ENTRY','kind','IDEA','data','{}'::jsonb));
    raise exception 'foreign method kind accepted'; exception when invalid_parameter_value then null; end;
  end if;
  assert (select revision from public.structured_analysis_sessions where id=s)=2;
  begin perform public.structured_save_v1(foreign_p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta));
   raise exception 'foreign project accepted'; exception when insufficient_privilege then null; end;
 end loop;
 begin perform public.structured_save_v1(p,null,null,gen_random_uuid(),jsonb_build_object('op','CREATE','data',meta||'{"method":"UNKNOWN"}'::jsonb));
  raise exception 'unknown method accepted'; exception when check_violation then null; end;
 assert (select count(*) from public.structured_analysis_sessions where project_id=p and title like 'PREVIEW33A %')=8;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $$ begin
 assert not exists(select 1 from public.structured_analysis_sessions where title like 'PREVIEW33A %');
 assert not exists(select 1 from public.structured_analysis_entries e join public.structured_analysis_sessions s on s.id=e.session_id where s.title like 'PREVIEW33A %');
end $$;
reset role;
