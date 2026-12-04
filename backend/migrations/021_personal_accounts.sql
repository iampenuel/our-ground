-- Additive V2 personal data, mediated by verified server identity and session.
-- No browser roles, direct table grants, schedules, or production fixtures.
create table app_private.personal_preferences (
 user_id uuid primary key references app_private.app_users(id) on delete cascade,
 interests text[] not null default '{}' check(interests <@ array['find','give','represent'] and cardinality(interests)<=3),
 community text not null default '' check(length(community)<=80),
 giving_types text[] not null default '{}' check(giving_types <@ array['food','goods','volunteer','financial'] and cardinality(giving_types)<=4),
 onboarding text not null check(onboarding in ('completed','dismissed')),
 notifications boolean not null default false
);
create table app_private.personal_saves (
 user_id uuid not null references app_private.app_users(id) on delete cascade,
 kind text not null check(kind in ('resource','organization','opportunity')),
 target_id uuid not null, saved_at timestamptz not null default now(), primary key(user_id,kind,target_id)
);
create table app_private.account_closures (
 user_id uuid primary key references app_private.app_users(id), requested_at timestamptz not null default now(),
 completed_at timestamptz
);
create table app_private.personal_notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references app_private.app_users(id) on delete cascade,
 event_key text not null check(length(event_key)<=100), message text not null check(length(message)<=200),
 created_at timestamptz not null default now(), read_at timestamptz, unique(user_id,event_key)
);
create index personal_notifications_user_idx on app_private.personal_notifications(user_id,created_at desc);
do $$ declare t text; r text; begin
 foreach t in array array['personal_preferences','personal_saves','account_closures','personal_notifications'] loop
  execute format('alter table app_private.%I enable row level security',t);
  execute format('revoke all on app_private.%I from public,our_ground_api',t);
  foreach r in array array['anon','authenticated'] loop
   if exists(select 1 from pg_roles where rolname=r) then execute format('revoke all on app_private.%I from %I',t,r); end if;
  end loop;
 end loop;
end $$;
create view app_private.save_targets with(security_barrier=true) as
 select 'resource'::text kind,s.id,s.title,'/resources/'||s.id::text href
 from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id
 join app_private.public_organizations o on o.id=s.organization_id where not(s.is_demo or l.is_demo or o.is_demo)
 union all select 'organization',o.id,o.name,
 '/resources/'||(select min(s.id::text) from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id where s.organization_id=o.id and not(s.is_demo or l.is_demo))
 from app_private.public_organizations o where not o.is_demo and exists(select 1 from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id where s.organization_id=o.id and not(s.is_demo or l.is_demo));
revoke all on app_private.save_targets from public,our_ground_api;

create function app_private.personal_request(p_actor uuid,p_action text,p_input jsonb,p_request_id uuid,p_session_hash text)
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
    from app_private.personal_saves b left join app_private.save_targets t on t.id=b.target_id and t.kind=b.kind where b.user_id=p_actor),'[]'),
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
create function app_private.closed_account_guard() returns trigger language plpgsql security definer set search_path=pg_catalog,app_private as $$
begin
 if new.account_status='active' and exists(select 1 from app_private.account_closures where user_id=new.id) then raise exception 'OG_ACCOUNT_SUSPENDED'; end if;
 return new;
end $$;
revoke all on function app_private.closed_account_guard() from public,our_ground_api;
create trigger closed_account_guard before update on app_private.app_users for each row execute function app_private.closed_account_guard();
