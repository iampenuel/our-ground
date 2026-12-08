-- Public, organization-published standing instructions. No organization membership,
-- submitted need, publication approval, or donation acceptance is inferred here.
-- The facility coordinates are US Census address matches. Directions use the street address.
create view app_private.official_giving_pathways with (security_barrier=true) as
with sites(org_id, name, city, address, phone, website, lat, lng) as (values
 ('c945ced4-e398-4cd2-a986-33333b3ffc30'::uuid,'Central Pennsylvania Food Bank','Harrisburg','3908 Corey Road, Harrisburg, PA 17109','717-564-1700','https://www.centralpafoodbank.org/',40.272470,-76.824581),
 ('5a81b246-265b-49c8-a35c-e4928c9cc430','State College Food Bank','State College','169 Gerald Street, State College, PA 16801','814-234-2310','https://scfoodbank.org/',40.827711,-77.809109),
 ('82436a01-41f8-43a9-9343-d91b08560fb8','Philabundance','Philadelphia','3616 South Galloway Street, Philadelphia, PA 19148',null,'https://www.philabundance.org/',39.902757,-75.156431)
), routes(id, org_id, contribution_type, category, title, instructions, source_url) as (values
 ('b19392a4-8eac-47c4-806a-b7ec173123cf'::uuid,'c945ced4-e398-4cd2-a986-33333b3ffc30'::uuid,'food','nonperishable_food','Arrange a food donation','Call the Harrisburg Healthy Food Hub before bringing food. Describe the items and quantity and confirm the drop-off hours with staff.','https://www.centralpafoodbank.org/ways-to-give/givefood/drop-off-locations/'),
 ('d035e347-5de8-4e90-8e23-42e93174660e','c945ced4-e398-4cd2-a986-33333b3ffc30','volunteer','community_service','Volunteer at the Harrisburg hub','Use the food bank’s volunteer page to choose the Harrisburg location and arrange an individual or group shift. Check availability before visiting.','https://www.centralpafoodbank.org/givetime/'),
 ('9de0216b-fcb4-4b5b-9603-1b7ca3a32cdc','5a81b246-265b-49c8-a35c-e4928c9cc430','food','nonperishable_food','Organize a food drive','Check the food bank’s guidelines, collect unopened food within its date, and follow the food drive instructions for delivery to Gerald Street.','https://scfoodbank.org/donate/food-donations/food-drives'),
 ('f6eeff1e-b8d5-41f9-b8e3-2cc05195e551','5a81b246-265b-49c8-a35c-e4928c9cc430','goods','hygiene','Contribute personal care supplies','Check the food bank’s current list for accepted hygiene supplies, including soap and oral care items. Follow its posted drop-off instructions.','https://scfoodbank.org/donate/current-needs-list'),
 ('960c5f33-c808-4fab-901c-b01658ad0ce0','5a81b246-265b-49c8-a35c-e4928c9cc430','goods','household','Contribute household supplies','Review the current non-food list for cleaning and household products before buying or delivering supplies.','https://scfoodbank.org/donate/current-needs-list'),
 ('8ca2573a-463a-436c-a0b2-ec69a470a60a','5a81b246-265b-49c8-a35c-e4928c9cc430','volunteer','community_service','Apply to volunteer individually or as a group','Use the volunteer application for individual service. For a group, contact the operations manager using the address on the volunteer page.','https://scfoodbank.org/volunteer/how-to-volunteer'),
 ('33b27a63-9586-4132-a5fc-bc25b49bf92b','82436a01-41f8-43a9-9343-d91b08560fb8','food','nonperishable_food','Schedule a food drive delivery','For a warehouse drop-off, email fooddrives@philabundance.org for an appointment. Food businesses can use the separate industry or retail contact on the same page.','https://www.philabundance.org/donate-food/')
)
select r.id,s.org_id as organization_id,s.name as organization_name,s.city,'PA'::text as state,s.address as street_address,s.phone,s.website,
 extensions.st_setsrid(extensions.st_makepoint(s.lng::float8,s.lat::float8),4326)::extensions.geography point,
 r.contribution_type,r.category,r.title,r.instructions,r.source_url,date '2026-12-07' as reviewed_at
from routes r join sites s using(org_id)
where current_date <= date '2026-12-07' + 180;

-- Only public facts are exposed. Existing review, expiry and privacy holds
-- continue to apply to submitted opportunities through public_opportunities.
create view app_private.public_giving_routes with (security_barrier=true) as
 select 'official'::text kind,id,organization_id,organization_name,city,state,street_address,phone,website,point,contribution_type,
 category,title,instructions,source_url,reviewed_at::timestamptz,null::timestamptz expires_at,null::uuid service_id,
 ''::text description,''::text restrictions,''::text requirements,source_url contribution_url
 from app_private.official_giving_pathways
 union all
 select 'reviewed',id,organization_id,organization_name,city,state,street_address,null,null,point,contribution_type,
 category,title,instructions,source_url,reviewed_at,expires_at,service_id,description,restrictions,requirements,contribution_url
 from app_private.public_opportunities where contribution_type in ('food','goods','volunteer');

revoke all on app_private.official_giving_pathways, app_private.public_giving_routes from public,our_ground_api;
grant select on app_private.public_giving_routes to our_ground_api;
do $$declare r text;begin foreach r in array array['anon','authenticated'] loop
 if exists(select 1 from pg_roles where rolname=r) then execute format('revoke all on app_private.official_giving_pathways,app_private.public_giving_routes from %I',r); end if;
end loop;end$$;

create or replace view app_private.save_targets with(security_barrier=true) as
 select 'resource'::text kind,s.id,s.title,'/resources/'||s.id::text href from app_private.public_services s
 join app_private.public_service_locations l on l.id=s.location_id join app_private.public_organizations o on o.id=s.organization_id where not(s.is_demo or l.is_demo or o.is_demo)
 union all select 'organization',o.id,o.name,'/resources/'||(select min(s.id::text) from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id where s.organization_id=o.id and not(s.is_demo or l.is_demo)) from app_private.public_organizations o where not o.is_demo and exists(select 1 from app_private.public_services s join app_private.public_service_locations l on l.id=s.location_id where s.organization_id=o.id and not(s.is_demo or l.is_demo))
 union all select 'opportunity',n.id,n.title,'/give?opportunity='||n.id::text from app_private.public_opportunities n
 union all select 'opportunity',id,title||' — '||organization_name,'/give?opportunity='||id::text from app_private.official_giving_pathways
 union all select 'organization',organization_id,organization_name,'/give?opportunity='||min(id::text) from app_private.official_giving_pathways group by organization_id,organization_name;
