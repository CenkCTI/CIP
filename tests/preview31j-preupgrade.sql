-- Create a real canonical journal before installing 101 in upgrade mode.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',false);
do $test$
declare p uuid:='b2000000-0000-4000-8000-000000000001'; s uuid;
begin
 select session_id into s from public.structured_save_v1(p,null,null,gen_random_uuid(),
 '{"op":"CREATE","data":{"method":"SB","title":"PREVIEW31J preupgrade original","question":"What was saved before migration 101?","questionId":null,"objective":"","scope":"Original scope","limitations":"","status":"DRAFT","reviewOn":null}}');
 perform public.structured_save_v1(p,s,1,gen_random_uuid(),
 '{"op":"METADATA","data":{"method":"SB","title":"PREVIEW31J preupgrade revised","question":"What was saved before migration 101?","questionId":null,"objective":"","scope":"New scope","limitations":"","status":"IN_PROGRESS","reviewOn":null}}');
end $test$;
reset role;
