import {normalizeEdenCityId} from '../shared/eden-assistant.ts';
import {searchGivingRoutes,inquiryContacts} from './public-giving.ts';
import { publicApiQuery } from './api-route.ts';
import type { Dependencies } from './app.ts';
import { publicDatabaseQuery } from './postgres.ts';
import { boundedJsonObject } from './request-safety.ts';
import { contributionTypes, opportunityCategories, opportunityMatchReasons, type Opportunity } from '../shared/opportunities.ts';
import { loopbackUrl } from '../shared/auth-security.ts';
import { UnavailableError } from './errors.ts';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
export async function handleOpportunities(request:Request,path:string,deps:Dependencies,queryDatabase:typeof publicDatabaseQuery=publicDatabaseQuery):Promise<Response>{
 const org=deps.organizations,url=new URL(request.url),enabled=!!org?.features?.opportunities&&(org.candidateOrigin?url.origin===org.candidateOrigin:loopbackUrl(url.origin));
 const directory=!!org?.features?.personal && (org.candidateOrigin?url.origin===org.candidateOrigin:loopbackUrl(url.origin));
 const browse=directory && request.method==='GET' && (path==='/opportunities/directory'||/^\/opportunities\/directory\/[a-f0-9-]+$/i.test(path));
 if(request.method==='GET'&&path==='/opportunities/status')return reply({enabled,...(directory?{directory:true}:{})});
 if(!enabled&&!browse)return reply({error:{code:'OPPORTUNITIES_DISABLED',message:'Reviewed community needs are not available on this site yet.'}},503);
 const invalid=()=>reply({error:{code:'VALIDATION_ERROR',message:'Check the opportunity search or report fields.'}},422);
 try{
  if(request.method==='GET'&&(path==='/opportunities'||path==='/opportunities/directory')){
   await deps.publicProtection?.admit('read',request);
   const query=publicApiQuery(url);
   if([...query.keys()].some(k=>!['location','type','category','radius','page'].includes(k)))return invalid();
   const type=query.get('type')||null,category=query.get('category')||null,location=query.get('location')||'',radius=Number(query.get('radius')??10),page=Number(query.get('page')??1);
   if(type&&!contributionTypes.includes(type as never)||category&&(!type||!opportunityCategories[type as keyof typeof opportunityCategories]?.includes(category))||location.length>100||![5,10,25,50].includes(radius)||!Number.isInteger(page)||page<1||page>100)return invalid();
   let point:{latitude:number;longitude:number}|null=null;
   if(location){await deps.publicProtection?.admit('resolve',request);const city=normalizeEdenCityId(location);point=browse&&city&&deps.directoryCity?await deps.directoryCity(city):await deps.resolvePlace(location);if(!point)return reply({error:{code:'LOCATION_NOT_FOUND',message:'Choose a city and state or a five-digit ZIP code.'}},422);}
   if(browse){
    const result=await searchGivingRoutes(point,radius,type,category,page,queryDatabase);
    let inquiries: ReturnType<typeof inquiryContacts> = [], inquiryUnavailable=false;
    if(point&&page===1){
     try {
      const args={lat:point.latitude,lng:point.longitude,radiusMiles:radius,category:type==='food'?'food' as const:null,page:1,pageSize:40,allowDemo:false};
      const nearby=await deps.repo.search(args);
      inquiries=inquiryContacts(nearby.items);
     } catch {inquiryUnavailable=true;}
    }
    return reply({...result,page,inquiries,inquiryUnavailable});
   }
   const rows=await queryDatabase('select app_private.public_opportunity_search($1,$2,$3,$4,$5,$6) as result',[point?.latitude??null,point?.longitude??null,radius,type,category,page]);
   const result=rows[0]?.result as {items:Opportunity[];total:number;page:number};
   if(!result||!Array.isArray(result.items))throw new Error('Unavailable');
   return reply({...result,items:result.items.map(item=>({...item,match_reasons:opportunityMatchReasons(item,type,category)}))});
  }
  if(browse){
   const id=path.split('/').pop()!;
   if(!uuid.test(id))return invalid();
   await deps.publicProtection?.admit('read',request);
   const rows=await queryDatabase("select to_jsonb(r)-'point' as result from app_private.public_giving_routes r where id=$1::uuid",[id]);
   return rows[0]?reply(rows[0].result):reply({error:{code:'NOT_FOUND',message:'This giving opportunity is no longer available.'}},404);
  }
  const match=/^\/opportunities\/([a-f0-9-]+)(\/report)?$/i.exec(path);if(!match||!uuid.test(match[1]))return reply({error:{code:'NOT_FOUND',message:'Opportunity not found.'}},404);
  if(request.method==='GET'&&!match[2]){
   await deps.publicProtection?.admit('read',request);
   const rows=await queryDatabase("select to_jsonb(n)-'point' as result from app_private.public_opportunities n where id=$1::uuid",[match[1]]);
   return rows[0]?reply({...rows[0].result,match_reasons:[]}):reply({error:{code:'NOT_FOUND',message:'This opportunity is no longer available.'}},404);
  }
  if(request.method==='POST'&&match[2]){
   await deps.publicProtection?.admit('report',request);const b=await boundedJsonObject(request);
   if(Object.keys(b).some(k=>!['reason','description'].includes(k))||!['outdated','unsafe_link','misleading','other'].includes(String(b.reason))||typeof b.description!=='string'||b.description.length>500)return invalid();
   await queryDatabase('select app_private.public_opportunity_report($1::uuid,$2::text,$3::text)',[match[1],b.reason,b.description]);return reply({submitted:true},202);
  }
  return reply({error:{code:'NOT_FOUND',message:'Opportunity action not found.'}},404);
 }catch(error){
  if((error as {code?:string}).code==='P0001')return reply({error:{code:'OPPORTUNITY_UNAVAILABLE',message:'This opportunity is no longer available. Refresh the page.'}},409);
  if(error instanceof UnavailableError)throw error;
  if(typeof(error as {status?:number}).status==='number')throw error;
  return reply({error:{code:'OPPORTUNITIES_UNAVAILABLE',message:'Community needs could not be loaded. Please try again.'}},503);
 }
}
