-- Preserve the actor/session checks and visibility views from 021/022.
-- A correlated, bounded lookup prevents the planner from computing organization
-- destinations for the entire directory before joining at most 100 saved items.
create or replace function app_private.personal_request(p_actor uuid,p_action text,p_input jsonb,p_request_id uuid,p_session_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,app_private as $$
declare target uuid; save_kind text; interests text[]; types text[]; prefs jsonb;
begin
 if p_actor is null or p_request_id is null or coalesce(p_session_hash,'')!~'^[a-f0-9]{64}$' then raise exception 'OG_REQUEST_CONTEXT_REQUIRED'; end if;
 if p_input is null or jsonb_typeof(p_input)<>'object' or pg_column_size(p_input)>4000 then raise exception 'OG_VALIDATION_ERROR'; end if;
 insert into app_private.app_users(id) values(p_actor) on conflict do nothing;
 -- Serialize mutations, closure, suspension and competing saves for this actor.
 perform 1 from app_private.app_users where id=p_actor for update;
 if (app_private.organization_request(p_actor,'session.check','{}',p_request_id,p_session_hash)->>'active')::boolean is not true
 or exists(select 1 from app_private.account_closures where user_id=p_actor) then raise exception 'OG_SESSION_EXPIRED'; end if;
 if p_action<>'personal.get' and not app_private.organization_limit('personal:'||p_actor::text,120,3600) then raise exception 'OG_RATE_LIMITED'; end if;
 case p_action
 when 'personal.get' then
  if p_input<>'{}' then raise exception 'OG_VALIDATION_ERROR'; end if;
  return jsonb_build_object('preferences',(select to_jsonb(p)-'user_id' from app_private.personal_preferences p where user_id=p_actor),
   'saved',coalesce((select jsonb_agg(jsonb_build_object('id',b.target_id,'kind',b.kind,'title',coalesce(t.title,'No longer available'),'href',t.href,'available',t.id is not null) order by b.saved_at desc,b.target_id)
    from app_private.personal_saves b left join lateral (select id,title,href from app_private.save_targets where id=b.target_id and kind=b.kind limit 1) t on true where b.user_id=p_actor),'[]'),
   'notifications',coalesce((select jsonb_agg(to_jsonb(n)-'user_id'-'event_key' order by n.created_at desc) from (select * from app_private.personal_notifications where user_id=p_actor and created_at>now()-interval '90 days' order by created_at desc limit 50) n),'[]'));
 when 'personal.preferences' then
  if not(p_input ?& array['interests','community','giving_types','onboarding','notifications'])
   or exists(select 1 from jsonb_object_keys(p_input) k where k not in ('interests','community','giving_types','onboarding','notifications'))
   or jsonb_typeof(p_input->'interests') is distinct from 'array' or jsonb_typeof(p_input->'giving_types') is distinct from 'array'
   or jsonb_typeof(p_input->'community') is distinct from 'string' or length(p_input->>'community')>80
   or p_input->>'community' ~ '[[:cntrl:]]' or coalesce(p_input->>'onboarding','') not in ('completed','dismissed')
   or jsonb_typeof(p_input->'notifications') is distinct from 'boolean' then raise exception 'OG_VALIDATION_ERROR'; end if;
  interests=array(select jsonb_array_elements_text(p_input->'interests'));types=array(select jsonb_array_elements_text(p_input->'giving_types'));
  if cardinality(interests)>3 or cardinality(types)>4 or not interests <@ array['find','give','represent'] or not types <@ array['food','goods','volunteer','financial']
   or array_position(interests,null) is not null or array_position(types,null) is not null
   or cardinality(interests)<>(select count(distinct x) from unnest(interests) x) or cardinality(types)<>(select count(distinct x) from unnest(types) x) then raise exception 'OG_VALIDATION_ERROR'; end if;
  insert into app_private.personal_preferences values(p_actor,interests,trim(p_input->>'community'),types,p_input->>'onboarding',(p_input->>'notifications')::boolean)
  on conflict(user_id) do update set interests=excluded.interests,community=excluded.community,giving_types=excluded.giving_types,onboarding=excluded.onboarding,notifications=excluded.notifications;
  if not (p_input->>'notifications')::boolean then delete from app_private.personal_notifications where user_id=p_actor; end if;
 when 'personal.save','personal.remove' then
  if not(p_input ?& array['id','kind']) or exists(select 1 from jsonb_object_keys(p_input) k where k not in ('id','kind')) or coalesce(p_input->>'kind','') not in ('resource','organization','opportunity') then raise exception 'OG_VALIDATION_ERROR'; end if;
  target=(p_input->>'id')::uuid; save_kind=p_input->>'kind'; if target is null then raise exception 'OG_VALIDATION_ERROR'; end if;
  if p_action='personal.remove' then delete from app_private.personal_saves where user_id=p_actor and kind=save_kind and target_id=target;
  else
   if not exists(select 1 from app_private.save_targets where id=target and kind=save_kind) then raise exception 'OG_NOT_FOUND'; end if;
   if (select count(*) from app_private.personal_saves where user_id=p_actor)>=100 and not exists(select 1 from app_private.personal_saves where user_id=p_actor and kind=save_kind and target_id=target) then raise exception 'OG_RATE_LIMITED'; end if;
   insert into app_private.personal_saves(user_id,kind,target_id) values(p_actor,save_kind,target) on conflict do nothing;
  end if;
 when 'personal.notifications.read' then
  if p_input<>'{}' then raise exception 'OG_VALIDATION_ERROR'; end if;
  update app_private.personal_notifications set read_at=now() where user_id=p_actor and read_at is null;
 when 'personal.close' then
  if p_input<>'{"confirmation":"DELETE"}'::jsonb then raise exception 'OG_VALIDATION_ERROR'; end if;
  delete from app_private.personal_saves where user_id=p_actor;
  delete from app_private.personal_preferences where user_id=p_actor;
  delete from app_private.personal_notifications where user_id=p_actor;
  delete from app_private.organization_memberships where user_id=p_actor;
  insert into app_private.account_closures(user_id) values(p_actor);
  update app_private.app_users set account_status='suspended',role='user' where id=p_actor;
  insert into app_private.organization_audit(actor_id,action,request_id,details) values(p_actor,'account.closure_requested',p_request_id,'{}');
 else raise exception 'OG_ACCESS_DENIED';
 end case;
 return '{"ok":true}'::jsonb;
exception when invalid_text_representation or check_violation or not_null_violation then raise exception 'OG_VALIDATION_ERROR';
end $$;
revoke all on function app_private.personal_request(uuid,text,jsonb,uuid,text) from public;
grant execute on function app_private.personal_request(uuid,text,jsonb,uuid,text) to our_ground_api;
