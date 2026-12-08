-- Disposable CI database only. Exercise the same profile as the release rehearsal.
begin;
\ir ../ops/phase1/restrict.sql
do $test$
declare principal uuid := gen_random_uuid(); request_id uuid := gen_random_uuid(); session text := repeat('a',64);
begin
  if has_function_privilege('our_ground_api','app_private.organization_request_pilot(uuid,text,jsonb,uuid,text)','execute')
     or has_function_privilege('our_ground_api','app_private.opportunity_request(uuid,text,jsonb,uuid,text)','execute')
     or has_function_privilege('anon','app_private.personal_request(uuid,text,jsonb,uuid,text)','execute')
     or has_table_privilege('authenticated','app_private.personal_saves','select') then
    raise exception 'Phase 1 grants differ';
  end if;
  set local role our_ground_api;
  if (app_private.organization_request(principal,'session.check','{}',request_id,session)->>'active')::boolean is not true then
    raise exception 'V1 session failed';
  end if;
  perform app_private.personal_request(principal,'personal.get','{}',request_id,session);
  begin
    perform app_private.organization_request(principal,'account.get','{}',request_id,session);
    raise exception 'Organization dispatcher unexpectedly accepted a pilot action';
  exception when raise_exception then
    if sqlerrm <> 'OG_ACCESS_DENIED' then raise; end if;
  end;
end $test$;
rollback;
