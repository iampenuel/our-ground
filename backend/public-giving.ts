import {publicDatabaseQuery} from './postgres.ts';
import type {Opportunity} from '../shared/opportunities.ts';
import type {ResourceCard} from '../shared/contracts.ts';

export async function searchGivingRoutes(point: {latitude:number;longitude:number}|null, radius:number,
  type:string|null, category:string|null, page:number, query=publicDatabaseQuery) {
  const rows=await query(`
    with center as (select case when $1::float8 is not null then
      extensions.st_setsrid(extensions.st_makepoint($2::float8,$1),4326)::extensions.geography end point),
    matches as materialized (
      select r.id,r.title,r.kind,r.contribution_type,r.category,r.organization_name,r.city,r.state,
        r.description,r.expires_at,extensions.st_distance(r.point,c.point)/1609.344 distance_miles
      from app_private.public_giving_routes r cross join center c
      where ($4::text is null or r.contribution_type=$4) and ($5::text is null or r.category=$5)
        and (c.point is null or extensions.st_dwithin(r.point,c.point,$3::float8*1609.344))
    ), page as (select * from matches order by distance_miles nulls last,expires_at nulls last,id limit 20 offset $6)
    select jsonb_build_object('total',(select count(*) from matches),'items',
      coalesce((select jsonb_agg(to_jsonb(p) order by distance_miles nulls last,expires_at nulls last,id) from page p),'[]')) result`,
    [point?.latitude??null,point?.longitude??null,radius,type,category,(page-1)*20]);
  return rows[0].result as {items:Opportunity[];total:number};
}

export function inquiryContacts(items:unknown[]) {
  const seen=new Set<string>();
  return (items as ResourceCard[]).filter(item=>{
    if(item.data_kind==='fictional_demo'||!(item.contact?.phone||item.contact?.website_url)||seen.has(item.organization.id))return false;
    seen.add(item.organization.id);
    return true;
  }).slice(0,8);
}
