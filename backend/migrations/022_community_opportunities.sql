-- Reviewed community needs. Historical fictional fundraising campaigns remain untouched.
create function app_private.opportunity_safe_url(value text) returns boolean language sql immutable set search_path=pg_catalog as $$
 select value is not null and length(value)<=500
 and value ~ '^https://[a-z0-9.-]+(/[^[:space:]\\#]*)?$'
 and substring(value from '^https://([^/]+)') ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'
 and substring(value from '^https://([^/]+)') !~ '^[0-9.]+$'
 and substring(value from '^https://([^/]+)') !~ '(^|\.)(localhost|local|test|invalid|example|paypal\.me|cash\.app|venmo\.com)$'
 and substring(value from '^https://([^/]+)') !~ '(^|\.)xn--';
$$;
revoke all on function app_private.opportunity_safe_url(text) from public,our_ground_api;

create function app_private.opportunity_validate(p jsonb) returns void language plpgsql set search_path=pg_catalog,app_private as $$
declare field text; maxlen integer; start_at timestamptz; end_at timestamptz;
begin
 if p is null or jsonb_typeof(p)<>'object' or pg_column_size(p)>8000
 or not(p ?& array['type','category','title','description','instructions','restrictions','requirements','contribution_url','starts_at','expires_at'])
 or exists(select 1 from jsonb_object_keys(p) k where k not in ('type','category','title','description','instructions','restrictions','requirements','contribution_url','starts_at','expires_at'))
 or coalesce(p->>'type','') not in ('food','goods','volunteer','financial')
 or coalesce(p->>'category','') not in ('nonperishable_food','fresh_food','meals','clothing','hygiene','household','sorting','delivery','community_service','general_fund')
 or not(case p->>'type' when 'food' then p->>'category' in ('nonperishable_food','fresh_food','meals') when 'goods' then p->>'category' in ('clothing','hygiene','household') when 'volunteer' then p->>'category' in ('sorting','delivery','community_service') when 'financial' then p->>'category'='general_fund' else false end)
 then raise exception 'OG_VALIDATION_ERROR'; end if;
 foreach field in array array['title','description','instructions','restrictions','requirements'] loop
  maxlen=case field when 'title' then 120 when 'description' then 1500 when 'instructions' then 1500 else 500 end;
  if jsonb_typeof(p->field) is distinct from 'string' or length(trim(p->>field))>maxlen or p->>field ~ '[[:cntrl:]]'
  or (field in ('title','description','instructions') and length(trim(p->>field))<5) then raise exception 'OG_VALIDATION_ERROR'; end if;
 end loop;
 if p->'contribution_url'<>'null'::jsonb and (jsonb_typeof(p->'contribution_url') is distinct from 'string' or not app_private.opportunity_safe_url(p->>'contribution_url') or p->>'contribution_url' !~ '^https://[a-z0-9.-]+(/[^[:space:]\\]*)?$' or length(p->>'contribution_url')>500) then raise exception 'OG_VALIDATION_ERROR'; end if;
 if p->>'type'='financial' and p->>'contribution_url' is null then raise exception 'OG_VALIDATION_ERROR'; end if;
 if jsonb_typeof(p->'expires_at') is distinct from 'string' or p->>'expires_at' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T' then raise exception 'OG_VALIDATION_ERROR'; end if;
 end_at=(p->>'expires_at')::timestamptz;
 if end_at<=statement_timestamp() or end_at>statement_timestamp()+interval '90 days' then raise exception 'OG_VALIDATION_ERROR'; end if;
 if p->'starts_at'<>'null'::jsonb then
  if jsonb_typeof(p->'starts_at') is distinct from 'string' then raise exception 'OG_VALIDATION_ERROR'; end if;
  start_at=(p->>'starts_at')::timestamptz;if start_at>=end_at then raise exception 'OG_VALIDATION_ERROR'; end if;
 end if;
exception when invalid_datetime_format or datetime_field_overflow then raise exception 'OG_VALIDATION_ERROR';
end $$;
revoke all on function app_private.opportunity_validate(jsonb) from public,our_ground_api;
create table app_private.community_opportunities (
 id uuid primary key default gen_random_uuid(), service_id uuid not null references app_private.services(id),
 organization_id uuid not null references app_private.organizations(id),
 author_id uuid not null references app_private.app_users(id), document jsonb not null,
 version integer not null default 1 check(version>0), status text not null default 'draft' check(status in ('draft','pending','approved','rejected','closed','withdrawn')),
 is_demo boolean not null, reviewer_id uuid references app_private.app_users(id), review_note text,
 evidence_url text, reviewed_at timestamptz, published_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(status<>'approved' or (reviewer_id is not null and reviewer_id<>author_id and reviewed_at is not null and published_at is not null and evidence_url is not null))
);
create index community_opportunities_service_idx on app_private.community_opportunities(service_id,status);
create index community_opportunities_queue_idx on app_private.community_opportunities(status,updated_at);
create index community_opportunities_author_idx on app_private.community_opportunities(author_id,updated_at);
create table app_private.opportunity_history (
 id bigint generated always as identity primary key, opportunity_id uuid not null references app_private.community_opportunities(id),
 actor_id uuid not null references app_private.app_users(id), version integer not null, action text not null,
 document jsonb not null, created_at timestamptz not null default now(), request_id uuid not null
);
create index opportunity_history_target_idx on app_private.opportunity_history(opportunity_id,id desc);
create trigger opportunity_history_immutable before update or delete on app_private.opportunity_history for each row execute function app_private.organization_audit_immutable();
create table app_private.opportunity_reports (
 id uuid primary key default gen_random_uuid(), opportunity_id uuid not null references app_private.community_opportunities(id),
 reason text not null check(reason in ('outdated','unsafe_link','misleading','other')), description text not null check(length(description)<=500),
 status text not null default 'pending' check(status in ('pending','resolved')), created_at timestamptz not null default now(),
 reviewer_id uuid references app_private.app_users(id), review_note text, resolved_at timestamptz
);
create index opportunity_reports_queue_idx on app_private.opportunity_reports(status,created_at);
do $$ declare t text; begin foreach t in array array['community_opportunities','opportunity_history','opportunity_reports'] loop
 execute format('alter table app_private.%I enable row level security',t);execute format('revoke all on app_private.%I from public,our_ground_api',t);
end loop;end $$;

create view app_private.public_opportunities with(security_barrier=true) as
select n.id,n.service_id,n.organization_id,o.name organization_name,l.city,l.state,l.street_address,l.point,
 n.document->>'type' contribution_type,n.document->>'category' category,n.document->>'title' title,
 n.document->>'description' description,n.document->>'instructions' instructions,n.document->>'restrictions' restrictions,
 n.document->>'requirements' requirements,n.document->>'contribution_url' contribution_url,
 (n.document->>'starts_at')::timestamptz starts_at,(n.document->>'expires_at')::timestamptz expires_at,
 n.version,n.reviewed_at,n.published_at,n.evidence_url source_url
from app_private.community_opportunities n
join app_private.public_services s on s.id=n.service_id and s.organization_id=n.organization_id
join app_private.public_service_locations l on l.id=s.location_id
join app_private.public_organizations o on o.id=n.organization_id
where n.status='approved' and n.reviewer_id<>n.author_id and n.reviewed_at is not null and n.published_at is not null
and not(n.is_demo or s.is_demo or l.is_demo or o.is_demo)
and (n.document->>'expires_at')::timestamptz>statement_timestamp()
and ((n.document->>'starts_at') is null or (n.document->>'starts_at')::timestamptz<=statement_timestamp())
and exists(select 1 from app_private.app_users u where u.id=n.author_id and u.account_status='active')
and exists(select 1 from app_private.organization_listing_access a join app_private.organization_memberships m on m.organization_id=a.organization_id and m.user_id=a.user_id where a.user_id=n.author_id and a.service_id=n.service_id and a.organization_id=n.organization_id)
and not exists(select 1 from app_private.services held join app_private.resource_source_records sr on sr.service_id=held.id join app_private.resource_privacy_holds h on h.source_id=sr.source_id and h.source_record_id=sr.source_record_id where held.location_id=l.id and h.released_at is null);
revoke all on app_private.public_opportunities from public;
grant select on app_private.public_opportunities to our_ground_api;
create or replace view app_private.save_targets with(security_barrier=true) as
 select 'resource'::text kind,s.id,s.title,'/resources/'||s.id::text href from app_private.public_services s
 join app_private.public_service_locations l on l.id=s.location_id join app_private.public_organizations o on o.id=s.organization_id where not(s.is_demo or l.is_demo or o.is_demo)
 union all select 'organization',o.id,o.name,'/resources/'||(select min(s.id::text) from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id where s.organization_id=o.id and not(s.is_demo or l.is_demo)) from app_private.public_organizations o where not o.is_demo and exists(select 1 from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id where s.organization_id=o.id and not(s.is_demo or l.is_demo))
 union all select 'opportunity',n.id,n.title,'/give?opportunity='||n.id::text from app_private.public_opportunities n;

create function app_private.opportunity_request(p_actor uuid,p_action text,p_input jsonb,p_request_id uuid,p_session_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,app_private as $$
declare entry app_private.community_opportunities%rowtype; listing app_private.services%rowtype; org app_private.organizations%rowtype;
 page_number integer; administrator boolean; target uuid; action_name text; doc jsonb; note text; response jsonb; report app_private.opportunity_reports%rowtype;
begin
 if p_input is null or jsonb_typeof(p_input)<>'object' or pg_column_size(p_input)>12000 then raise exception 'OG_VALIDATION_ERROR'; end if;
 if (app_private.organization_request(p_actor,'session.check','{}',p_request_id,p_session_hash)->>'active')::boolean is not true then raise exception 'OG_SESSION_EXPIRED'; end if;
 select role='admin' into administrator from app_private.app_users where id=p_actor for share;
 if exists(select 1 from app_private.account_closures where user_id=p_actor) then raise exception 'OG_SESSION_EXPIRED'; end if;
 if p_action like 'opportunity.admin.%' and not administrator then raise exception 'OG_ACCESS_DENIED'; end if;
 if p_action in ('opportunity.list','opportunity.admin.queue') then
  if exists(select 1 from jsonb_object_keys(p_input) k where k<>'page') or coalesce(p_input->>'page','1') !~ '^[1-9][0-9]{0,3}$' then raise exception 'OG_VALIDATION_ERROR'; end if;
  page_number=coalesce((p_input->>'page')::integer,1);
  if page_number>1000 then raise exception 'OG_VALIDATION_ERROR'; end if;
 end if;
 if p_action='opportunity.list' then
  return (with permitted as materialized (
   select candidate.*,case when candidate.status='approved' and (candidate.document->>'expires_at')::timestamptz<=statement_timestamp() then 'expired' else candidate.status end display_status
   from app_private.community_opportunities candidate where candidate.author_id=p_actor or exists(select 1 from app_private.organization_listing_access a join app_private.organization_memberships m on m.user_id=a.user_id and m.organization_id=a.organization_id join app_private.organizations o on o.id=a.organization_id where a.user_id=p_actor and a.service_id=candidate.service_id and o.suspended_at is null)
  ), page_rows as (select * from permitted order by updated_at desc,id limit 50 offset (page_number-1)*50)
  select jsonb_build_object('items',coalesce((select jsonb_agg(x order by x.updated_at desc,x.id) from page_rows x),'[]'),'page',page_number,'total',(select count(*) from permitted)));
 end if;
 if p_action='opportunity.admin.queue' then
  return jsonb_build_object('items',coalesce((select jsonb_agg(x order by case when x.status='pending' then 0 else 1 end,x.updated_at,x.id) from (select * from app_private.community_opportunities order by case when status='pending' then 0 else 1 end,updated_at,id limit 50 offset (page_number-1)*50) x),'[]'),
   'reports',coalesce((select jsonb_agg(x order by x.created_at,x.id) from (select * from app_private.opportunity_reports where status='pending' order by created_at,id limit 50 offset (page_number-1)*50) x),'[]'),
   'page',page_number,'total',(select count(*) from app_private.community_opportunities),'report_total',(select count(*) from app_private.opportunity_reports where status='pending'));
 end if;
 if not app_private.organization_limit('opportunity:'||p_actor::text,60,3600) then raise exception 'OG_RATE_LIMITED'; end if;
 if p_action='opportunity.admin.report' then
  if not(p_input ?& array['id','review_note']) or exists(select 1 from jsonb_object_keys(p_input) k where k not in ('id','review_note')) or length(trim(coalesce(p_input->>'review_note',''))) not between 5 and 1000 then raise exception 'OG_VALIDATION_ERROR'; end if;
  update app_private.opportunity_reports set status='resolved',reviewer_id=p_actor,review_note=p_input->>'review_note',resolved_at=now() where id=(p_input->>'id')::uuid and status='pending' returning * into report;
  if not found then raise exception 'OG_CONFLICT'; end if;
  insert into app_private.organization_audit(actor_id,action,target_id,request_id,details) values(p_actor,'opportunity.report_resolved',report.opportunity_id,p_request_id,'{}');return '{"ok":true}';
 end if;
 if p_action='opportunity.create' then
  if not(p_input ?& array['service_id','document']) or exists(select 1 from jsonb_object_keys(p_input) k where k not in ('service_id','document')) then raise exception 'OG_VALIDATION_ERROR'; end if;
  select * into listing from app_private.services where id=(p_input->>'service_id')::uuid for share;
  if not found then raise exception 'OG_NOT_FOUND'; end if;
 else
  if not(p_input ?& array['id','expected_version']) or (p_input->>'expected_version')!~'^[1-9][0-9]{0,8}$' then raise exception 'OG_VALIDATION_ERROR'; end if;
  select * into entry from app_private.community_opportunities where id=(p_input->>'id')::uuid for update;
  if not found then raise exception 'OG_NOT_FOUND'; end if;
  if entry.version<>(p_input->>'expected_version')::integer then raise exception 'OG_CONFLICT'; end if;
  select * into listing from app_private.services where id=entry.service_id for share;
 end if;
 select * into org from app_private.organizations where id=listing.organization_id for update;
 if p_action not like 'opportunity.admin.%' then
  if org.suspended_at is not null then raise exception 'OG_ACCESS_REVOKED'; end if;
  perform 1 from app_private.organization_memberships m join app_private.organization_listing_access a on a.user_id=m.user_id and a.organization_id=m.organization_id
   where m.user_id=p_actor and m.organization_id=listing.organization_id and a.service_id=listing.id for share of m,a;
  if not found then raise exception 'OG_NOT_FOUND'; end if;
 end if;
 if p_action in ('opportunity.create','opportunity.edit') then
  if p_action='opportunity.edit' and exists(select 1 from jsonb_object_keys(p_input) k where k not in ('id','expected_version','document')) then raise exception 'OG_VALIDATION_ERROR'; end if;
  doc=p_input->'document';perform app_private.opportunity_validate(doc);
  if p_action='opportunity.create' then
   if (select count(*) from app_private.community_opportunities where organization_id=org.id and status in ('draft','pending','approved'))>=30 then raise exception 'OG_RATE_LIMITED'; end if;
   insert into app_private.community_opportunities(service_id,organization_id,author_id,document,is_demo) values(listing.id,org.id,p_actor,doc,listing.is_demo or org.is_demo or (select is_demo from app_private.service_locations where id=listing.location_id)) returning * into entry;
  else
   update app_private.community_opportunities set document=doc,author_id=p_actor,version=version+1,status='draft',reviewer_id=null,review_note=null,evidence_url=null,reviewed_at=null,published_at=null,updated_at=now() where id=entry.id returning * into entry;
  end if;
 elsif p_action='opportunity.submit' then
  if exists(select 1 from jsonb_object_keys(p_input) k where k not in ('id','expected_version')) or entry.status not in ('draft','rejected') then raise exception 'OG_CONFLICT'; end if;
  perform app_private.opportunity_validate(entry.document);
  update app_private.community_opportunities set status='pending',updated_at=now() where id=entry.id returning * into entry;
 elsif p_action='opportunity.close' or p_action='opportunity.admin.withdraw' then
  if exists(select 1 from jsonb_object_keys(p_input) k where k not in ('id','expected_version','review_note')) then raise exception 'OG_VALIDATION_ERROR'; end if;
  if p_action='opportunity.admin.withdraw' and length(trim(coalesce(p_input->>'review_note',''))) not between 5 and 1000 then raise exception 'OG_VALIDATION_ERROR'; end if;
  update app_private.community_opportunities set status=case when p_action='opportunity.close' then 'closed' else 'withdrawn' end,updated_at=now(),review_note=coalesce(p_input->>'review_note',review_note) where id=entry.id returning * into entry;
 elsif p_action='opportunity.admin.decide' then
  if exists(select 1 from jsonb_object_keys(p_input) k where k not in ('id','expected_version','decision','review_note','evidence_url','reviewed_url')) or coalesce(p_input->>'decision','') not in ('approved','rejected') or length(trim(coalesce(p_input->>'review_note',''))) not between 5 and 1000 then raise exception 'OG_VALIDATION_ERROR'; end if;
  if entry.status<>'pending' then raise exception 'OG_CONFLICT'; end if;
  if entry.author_id=p_actor or exists(select 1 from app_private.organization_memberships where user_id=p_actor and organization_id=entry.organization_id) then raise exception 'OG_SELF_REVIEW'; end if;
  if p_input->>'decision'='approved' then
   perform app_private.opportunity_validate(entry.document);
   if org.suspended_at is not null or not exists(select 1 from app_private.public_services where id=entry.service_id) then raise exception 'OG_ACCESS_REVOKED'; end if;
   perform 1 from app_private.app_users where id=entry.author_id and account_status='active' for share;if not found then raise exception 'OG_ACCESS_REVOKED'; end if;
   perform 1 from app_private.organization_listing_access a join app_private.organization_memberships m on m.user_id=a.user_id and m.organization_id=a.organization_id where a.user_id=entry.author_id and a.service_id=entry.service_id for share of a,m;if not found then raise exception 'OG_ACCESS_REVOKED'; end if;
   if coalesce(p_input->>'evidence_url','') !~ '^https://[a-z0-9.-]+(/[^[:space:]\\]*)?$' or not app_private.opportunity_safe_url(p_input->>'evidence_url') then raise exception 'OG_VALIDATION_ERROR'; end if;
   if entry.document->>'contribution_url' is not null then
    -- Pilot: the exact link and official host must both be independently reviewed.
    if p_input->>'reviewed_url' is distinct from entry.document->>'contribution_url'
     or lower(substring(entry.document->>'contribution_url' from '^https://([^/]+)')) is distinct from lower(substring(org.website_url from '^https://([^/]+)')) then raise exception 'OG_VALIDATION_ERROR'; end if;
   end if;
  end if;
  update app_private.community_opportunities set status=p_input->>'decision',reviewer_id=p_actor,review_note=p_input->>'review_note',evidence_url=p_input->>'evidence_url',reviewed_at=now(),published_at=case when p_input->>'decision'='approved' then now() else null end,updated_at=now() where id=entry.id returning * into entry;
  if exists(select 1 from app_private.personal_preferences where user_id=entry.author_id and notifications) then
   insert into app_private.personal_notifications(user_id,event_key,message) values(entry.author_id,'opportunity:'||entry.id||':'||entry.version,'An opportunity review decision is ready in your organization workspace.') on conflict do nothing;
   delete from app_private.personal_notifications where user_id=entry.author_id and (created_at<now()-interval '90 days' or id in (select id from app_private.personal_notifications where user_id=entry.author_id order by created_at desc offset 100));
  end if;
 else raise exception 'OG_ACCESS_DENIED';
 end if;
 insert into app_private.opportunity_history(opportunity_id,actor_id,version,action,document,request_id) values(entry.id,p_actor,entry.version,p_action,entry.document,p_request_id);
 insert into app_private.organization_audit(actor_id,action,target_id,organization_id,request_id,details) values(p_actor,p_action,entry.id,entry.organization_id,p_request_id,jsonb_build_object('version',entry.version,'status',entry.status));
 return to_jsonb(entry);
exception when invalid_text_representation or check_violation or not_null_violation then raise exception 'OG_VALIDATION_ERROR';
end $$;
revoke all on function app_private.opportunity_request(uuid,text,jsonb,uuid,text) from public;
grant execute on function app_private.opportunity_request(uuid,text,jsonb,uuid,text) to our_ground_api;

create function app_private.public_opportunity_search(p_lat double precision,p_lng double precision,p_radius double precision,p_type text,p_category text,p_page integer)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,app_private,extensions as $$
begin
 if p_page is null or p_page not between 1 and 100 or p_radius is null or p_radius not between 1 and 50 or (p_lat is null)<>(p_lng is null)
 or p_lat is not null and (not p_lat between -90 and 90 or not p_lng between -180 and 180)
 or p_type is not null and p_type not in ('food','goods','volunteer','financial') or length(coalesce(p_category,''))>40 then raise exception 'OG_VALIDATION_ERROR'; end if;
 return (with matches as materialized (
  select n.*,case when p_lat is not null then extensions.st_distance(n.point,extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326)::extensions.geography)/1609.344 end distance_miles
  from app_private.public_opportunities n where (p_type is null or contribution_type=p_type) and (p_category is null or category=p_category)
  and (p_lat is null or extensions.st_dwithin(n.point,extensions.st_setsrid(extensions.st_makepoint(p_lng,p_lat),4326)::extensions.geography,p_radius*1609.344))
 ), results as (select * from matches order by distance_miles asc nulls last,expires_at asc,id asc limit 20 offset (p_page-1)*20)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(r)-'point' order by r.distance_miles asc nulls last,r.expires_at,r.id) from results r),'[]'),'total',(select count(*) from matches),'page',p_page));
end $$;
revoke all on function app_private.public_opportunity_search(double precision,double precision,double precision,text,text,integer) from public;
grant execute on function app_private.public_opportunity_search(double precision,double precision,double precision,text,text,integer) to our_ground_api;
create function app_private.public_opportunity_report(p_id uuid,p_reason text,p_description text) returns uuid language plpgsql security definer set search_path=pg_catalog,app_private as $$
declare report_id uuid;
begin
 if p_reason not in ('outdated','unsafe_link','misleading','other') or p_description is null or length(p_description)>500 then raise exception 'OG_VALIDATION_ERROR'; end if;
 if not exists(select 1 from app_private.public_opportunities where id=p_id) then raise exception 'OG_NOT_FOUND'; end if;
 insert into app_private.opportunity_reports(opportunity_id,reason,description) values(p_id,p_reason,p_description) returning id into report_id;return report_id;
end $$;
revoke all on function app_private.public_opportunity_report(uuid,text,text) from public;
grant execute on function app_private.public_opportunity_report(uuid,text,text) to our_ground_api;
-- No browser role inherits access even if its deployment has changed default grants.
do $$ declare r text;begin foreach r in array array['anon','authenticated'] loop if exists(select 1 from pg_roles where rolname=r) then
 execute format('revoke all on app_private.community_opportunities,app_private.opportunity_history,app_private.opportunity_reports,app_private.public_opportunities,app_private.save_targets from %I',r);
 execute format('revoke all on function app_private.opportunity_request(uuid,text,jsonb,uuid,text),app_private.public_opportunity_search(double precision,double precision,double precision,text,text,integer),app_private.public_opportunity_report(uuid,text,text),app_private.opportunity_validate(jsonb),app_private.opportunity_safe_url(text),app_private.personal_request(uuid,text,jsonb,uuid,text),app_private.closed_account_guard() from %I',r);
end if;end loop;end $$;
