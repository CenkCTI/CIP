set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001';t uuid:='b6000000-0000-4000-8000-000000000002';
begin
 if public.save_detection_opportunity_v1(p,t,0,'Telemetry not verified','Analyst idea','False positives','Limited data','Notes',null)<>1 then raise exception 'create failed';end if;
 if public.save_detection_opportunity_v1(p,t,1,'Telemetry not verified','Updated idea','','','',null)<>2 then raise exception 'update failed';end if;
 begin perform public.save_detection_opportunity_v1(p,t,1,'','Stale idea','','','',null);raise exception 'stale edit accepted';exception when serialization_failure then null;end;
 begin perform public.save_detection_opportunity_v1(p,t,2,'','Invalid evidence','','','','b5000000-0000-4000-8000-000000000099');raise exception 'invalid evidence accepted';exception when insufficient_privilege then null;end;
 begin update public.technique_detection_opportunities set detection_idea='Direct bypass';raise exception 'direct write accepted';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',false);
do $test$ begin
 if exists(select 1 from public.technique_detection_opportunities where project_id='b2000000-0000-4000-8000-000000000001') then raise exception 'cross-owner disclosure';end if;
 begin perform public.save_detection_opportunity_v1('b2000000-0000-4000-8000-000000000001','b6000000-0000-4000-8000-000000000002',2,'','Other owner','','','',null);raise exception 'cross-owner write';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role anon;
do $test$ begin
 begin perform 1 from public.technique_detection_opportunities;raise exception 'anonymous read';exception when insufficient_privilege then null;end;
end $test$;
reset role;
