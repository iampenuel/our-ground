import type { DirectoryCityLookup } from './directory-city.ts';
import { publicDatabaseQuery } from './postgres.ts';
import { EdenProviderError } from './eden-provider.ts';
import { v2Features } from '../shared/v2-release.ts';
import type { EdenGivingContext } from '../shared/eden-giving.ts';
import type { EdenAction } from '../shared/eden-assistant.ts';
import type { Opportunity } from '../shared/opportunities.ts';
const reject = (): never => { throw new EdenProviderError('EDEN_GIVING_UNAVAILABLE', 409); };
type Query = Pick<EdenGivingContext, 'cityId' | 'contributionType' | 'radius'>;
type Result = { items: Opportunity[]; total: number };
/** Only a restricted public projection is queried; organization prose never enters Gemini. */
export function createEdenGiving(env: Record<string, string | undefined>, locate?: DirectoryCityLookup,
  query = publicDatabaseQuery) {
  const enabled = v2Features(env).opportunities && !!locate;
  async function search(q: Query): Promise<Result> {
    if (!enabled) return reject();
    const point = await locate!(q.cityId);
    const rows = await query('select app_private.public_opportunity_search($1,$2,$3,$4,$5,$6) result', [point.latitude, point.longitude, q.radius, q.contributionType, null, 1]);
    const result = rows[0]?.result as Result;
    if (!result || !Number.isSafeInteger(result.total) || result.total<0 || !Array.isArray(result.items) || result.items.length !== Math.min(result.total, 20)
      || result.items.some(r => r.contribution_type !== q.contributionType || !Number.isFinite(r.distance_miles) || r.distance_miles! < 0 || r.distance_miles! > q.radius)) return reject();
    return result;
  }
  async function inspect(context?: EdenGivingContext) {
    if (!context) return [];
    const result = await search(context);
    if (JSON.stringify(result.items.map(r => r.id)) !== JSON.stringify(context.ids)) return reject();
    const facts = [{ id: 'giving-count', text: `${result.total} active reviewed ${context.contributionType} opportunities match the selected area and ${context.radius}-mile distance.${result.total ? ' The results are ordered by straight-line distance, then expiration date and stable ID.' : ' No matching needs are currently published. You can try different filters or the official giving pathways.'}` },
      { id: 'giving-trust', text: 'Our Ground does not process contributions or guarantee acceptance. Confirm arrangements directly with the organization.' }];
    const selected = context.selectedIndex ? result.items[context.selectedIndex - 1] : undefined;
    if (selected) facts.push({ id: 'giving-selected', text: `Opportunity ${context.selectedIndex} matches the requested contribution type and is ${selected.distance_miles!.toFixed(1)} miles from the selected area center, a straight-line estimate. It expires on ${new Date(selected.expires_at).toISOString().slice(0, 10)}.` },
      { id: 'giving-instructions', text: 'The current approved contribution instructions, requirements, restrictions, and official destination are displayed in the open opportunity. Read those details before contributing. Organization-submitted text stays on the website and is not sent to Gemini.' });
    return facts;
  }
  async function prepare(action: EdenAction, before?: EdenGivingContext) {
    if (!enabled) return reject();
    if (action.type === 'giving-search') await search({ cityId: action.city, contributionType: action.contributionType, radius: action.radius });
    else if (action.type === 'giving-open') { if (!before?.ids[action.index - 1]) return reject(); await inspect(before); }
    else return reject();
  }
  async function reconcile(action: EdenAction, before: EdenGivingContext | undefined, after: EdenGivingContext | undefined) {
    if (!after) return reject();
    if (action.type === 'giving-search' && (after.cityId !== action.city || after.contributionType !== action.contributionType || after.radius !== action.radius || after.selectedIndex)) return reject();
    if (action.type === 'giving-open' && (!before || after.selectedIndex !== action.index || JSON.stringify({ ...before, selectedIndex: action.index }) !== JSON.stringify(after))) return reject();
    return inspect(after);
  }
  return { prepare, inspect, reconcile };
}
