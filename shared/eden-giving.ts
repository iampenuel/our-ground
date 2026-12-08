import { normalizeEdenCityId, type EdenCityId, type EdenRadius } from './eden-assistant.ts';
import { contributionTypes, type ContributionType } from './opportunities.ts';
export type EdenGivingContext = { cityId: EdenCityId; contributionType: ContributionType; radius: EdenRadius; ids: string[]; selectedIndex?: number };
export function validateEdenGivingContext(value: unknown): EdenGivingContext | null {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype,null].includes(Object.getPrototypeOf(value))) return null;
  const d = Object.getOwnPropertyDescriptors(value);
  if (Reflect.ownKeys(value).some(k => typeof k !== 'string' || !('value' in d[k]))) return null;
  const v = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.value]));
  if (Object.keys(v).some(k => !['cityId', 'contributionType', 'radius', 'ids', 'selectedIndex'].includes(k))) return null;
  if(Array.isArray(v.ids) && (Object.getPrototypeOf(v.ids)!==Array.prototype || Reflect.ownKeys(v.ids).length!==v.ids.length+1 || Object.values(Object.getOwnPropertyDescriptors(v.ids)).some(d=>!('value' in d))))return null;
  const cityId = normalizeEdenCityId(v.cityId);
  if (!cityId || !contributionTypes.includes(v.contributionType) || ![5, 10, 25, 50].includes(v.radius)
    || !Array.isArray(v.ids) || v.ids.length > 20 || new Set(v.ids).size !== v.ids.length
    || !v.ids.every(id => typeof id === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(id))
    || ('selectedIndex' in v && (!Number.isInteger(v.selectedIndex) || v.selectedIndex < 1 || v.selectedIndex > v.ids.length))) return null;
  return { cityId, contributionType: v.contributionType, radius: v.radius, ids: [...v.ids], ...('selectedIndex' in v ? { selectedIndex: v.selectedIndex } : {}) };
}
/** No transcript is forwarded. Only a complete, narrow public request is recognized. */
export function reduceGivingRequest(raw: string, context?: EdenGivingContext) {
  const text = raw.toLowerCase().trim().replace(/^please /, '').replace(/[.!?]+$/, '');
  const search = /^(?:find|search|show(?: me)?) (food|goods|volunteer|financial) (?:giving )?opportunities (?:near|in) (.+?)(?: within (5|10|25|50) miles)?$/.exec(text);
  if (search) {
    const cityId = normalizeEdenCityId(search[2]);
    if (cityId) return { goal: 'find-opportunities' as const, contributionType: search[1] as ContributionType, cityId, radius: Number(search[3] ?? 10) as EdenRadius };
  }
  const donor = /^(?:(?:where|how) can (?:i|we|my organization|our organization) |(?:i|we|my organization|our organization) (?:wants?|would like) to )?(?:(?:give|donate|contribute) (food|groceries|goods|supplies|clothing|time)|((?:volunteer)))(?: (?:near|in) (.+?))?(?: within (5|10|25|50) miles)?$/.exec(text);
  if(donor){
    const type=donor[1]??donor[2];
    if(!donor[3])return {goal:'navigate-public' as const,page:'give' as const};
    const cityId=normalizeEdenCityId(donor[3]);
    if(cityId)return {goal:'find-opportunities' as const,contributionType:(['food','groceries'].includes(type)?'food':['time','volunteer'].includes(type)?'volunteer':'goods') as ContributionType,cityId,radius:Number(donor[4]??10) as EdenRadius};
  }
  const open = /^(?:open|explain|read(?: instructions for)?) (?:giving )?(?:opportunity|pathway|result) (\d{1,2})$/.exec(text);
  if (open && context && Number(open[1]) >= 1 && Number(open[1]) <= context.ids.length) return { goal: 'inspect-opportunity' as const, ordinal: Number(open[1]) };
  return null;
}
