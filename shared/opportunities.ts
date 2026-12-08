export const contributionTypes=['food','goods','volunteer','financial'] as const;
export type ContributionType=typeof contributionTypes[number];
export const opportunityCategories:Record<ContributionType,readonly string[]>={food:['nonperishable_food','fresh_food','meals'],goods:['clothing','hygiene','household'],volunteer:['sorting','delivery','community_service'],financial:['general_fund']};
export type OpportunityDocument={type:ContributionType;category:string;title:string;description:string;instructions:string;restrictions:string;requirements:string;contribution_url:string|null;starts_at:string|null;expires_at:string};
export type Opportunity={kind?:"official"|"reviewed";phone?:string|null;website?:string|null;id:string;service_id:string;organization_id:string;organization_name:string;city:string;state:string;street_address:string|null;contribution_type:ContributionType;category:string;title:string;description:string;instructions:string;restrictions:string;requirements:string;contribution_url:string|null;starts_at:string|null;expires_at:string;version:number;reviewed_at:string;published_at:string;source_url:string;distance_miles:number|null;match_reasons:string[]};
export type OpportunityDraft={id:string;service_id:string;organization_id:string;author_id:string;document:OpportunityDocument;version:number;status:string;display_status?:string;is_demo:boolean;reviewer_id:string|null;review_note:string|null;updated_at:string};
export function opportunityUrl(value:unknown):string|null{
 if(typeof value!=='string'||value.length>500||!/^https:\/\/[a-z0-9.-]+(?:\/[^\s\\]*)?$/.test(value))return null;
 try{const u=new URL(value);if(u.username||u.password||u.port||u.hash||!u.hostname.includes('.')||/^(?:\d+\.){3}\d+$/.test(u.hostname)||/(?:^|\.)(?:localhost|local|test|invalid|example)$/.test(u.hostname)||['paypal.me','cash.app','venmo.com'].some(host=>u.hostname===host||u.hostname.endsWith('.'+host))||u.hostname.startsWith('xn--')||u.hostname.includes('.xn--'))return null;return value;}catch{return null;}
}
export function validOpportunityDocument(v:unknown,now=Date.now()):v is OpportunityDocument{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;const d=v as Record<string,unknown>;
 const keys=['type','category','title','description','instructions','restrictions','requirements','contribution_url','starts_at','expires_at'];
 if(Object.keys(d).length!==keys.length||Object.keys(d).some(k=>!keys.includes(k))||!contributionTypes.includes(d.type as ContributionType)||!opportunityCategories[d.type as ContributionType].includes(String(d.category)))return false;
 for(const [key,min,max] of [['title',5,120],['description',5,1500],['instructions',5,1500],['restrictions',0,500],['requirements',0,500]] as const){if(typeof d[key]!=='string'||(d[key] as string).trim().length<min||(d[key] as string).length>max||/[\u0000-\u001f\u007f]/.test(d[key] as string))return false;}
 if(d.contribution_url!==null&&!opportunityUrl(d.contribution_url)||d.type==='financial'&&d.contribution_url===null)return false;
 const end=typeof d.expires_at==='string'?Date.parse(d.expires_at):NaN;
 const start=d.starts_at===null?null:typeof d.starts_at==='string'?Date.parse(d.starts_at):NaN;
 return Number.isFinite(end)&&end>now&&end<=now+90*86400000&&(start===null||Number.isFinite(start)&&start<end);
}
export function opportunityMatchReasons(item:Pick<Opportunity,'distance_miles'>,type:string|null,category:string|null){
 return [...(type?['Matches your selected contribution type.']:[]),...(category?['Matches the requested item or activity category.']:[]),...(item.distance_miles!==null?[`Within your selected distance (${item.distance_miles.toFixed(1)} miles, straight-line estimate).`]:[]),'Current reviewed opportunity; ordered by distance, then expiration date and stable ID.'];
}
