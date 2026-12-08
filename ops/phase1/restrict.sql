-- Install after 021–023, in the same transaction as production migration.
-- Preserve the V1 session function signature for the previous deployment.
do $phase$
begin
  if to_regprocedure('app_private.organization_request_pilot(uuid,text,jsonb,uuid,text)') is null then
    alter function app_private.organization_request(uuid,text,jsonb,uuid,text)
      rename to organization_request_pilot;
  end if;
end $phase$;
revoke all on function app_private.organization_request_pilot(uuid,text,jsonb,uuid,text)
  from public, our_ground_api, anon, authenticated;

create or replace function app_private.organization_request(
  p_actor uuid, p_action text, p_input jsonb, p_request_id uuid, p_session_hash text
) returns jsonb language plpgsql security definer set search_path=pg_catalog,app_private as $phase$
begin
  if p_action is null or p_action not in ('session.check','session.revoke') then
    raise exception using errcode='P0001',message='OG_ACCESS_DENIED';
  end if;
  return app_private.organization_request_pilot(p_actor,p_action,p_input,p_request_id,p_session_hash);
end $phase$;
revoke all on function app_private.organization_request(uuid,text,jsonb,uuid,text)
  from public, anon, authenticated;
grant execute on function app_private.organization_request(uuid,text,jsonb,uuid,text) to our_ground_api;

revoke all on function
  app_private.opportunity_request(uuid,text,jsonb,uuid,text),
  app_private.public_opportunity_search(double precision,double precision,double precision,text,text,integer),
  app_private.public_opportunity_report(uuid,text,text)
  from public, our_ground_api, anon, authenticated;
revoke all on app_private.public_opportunities from public, our_ground_api, anon, authenticated;
