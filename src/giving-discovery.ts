import { performEdenVisibleAction } from './eden/visible-action';
import { registerEdenGiving, setEdenGivingContext, edenGivingContext, type GivingAction } from './eden/giving-bridge';
import { directoryContacts, officialDetail } from './giving-directory-view';
import type {ResourceCard} from '../shared/contracts';
import { edenCityQuery, normalizeEdenCityId } from '../shared/eden-assistant';
import './giving-discovery.css';
import { apiRequest } from './api-client';
import { isSignInConfigured, authClient, onAccountIdentityChange } from './backend-client';
import { opportunityCategories, type ContributionType, type Opportunity } from '../shared/opportunities';
import type { PersonalAccount } from '../shared/personal-account';
import { escapeHtml as esc } from './ui';

const label = (value: string) => value.replaceAll('_', ' ');
const date = (value: string) => new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
type SearchResult = { items: Opportunity[]; total: number; page: number; inquiries?:ResourceCard[]; inquiryUnavailable?:boolean };
/** Public facts only. Saved preferences are used locally after an explicit click. */
export function mountGivingDiscovery(root: HTMLElement): () => void {
  let disposed = false, generation = 0, controller = new AbortController();
  let personal = false, directory = false, reports = false;
  let unregisterGiving = () => {};
  const lifetime = new AbortController();
  const current = (n: number) => !disposed && n === generation;
  const stopIdentity = onAccountIdentityChange(() => {
    // Do not retain another person's optional prefill on account switching.
    root.querySelector<HTMLFormElement>('form[data-search]')?.reset();
  });
  void start();
  async function start() {
    try {
      const [status, account] = await Promise.all([
        apiRequest<{ enabled: boolean; directory?:boolean }>('opportunities/status', { signal: lifetime.signal }),
        apiRequest<{ features?: { personal: boolean } }>('org/status', { signal: lifetime.signal }).catch(() => ({} as { features?: { personal: boolean } })),
      ]);
      if (disposed) return;
      directory=status.directory===true;
      reports=status.enabled;
      if (!status.enabled && !directory) {
        root.innerHTML = '<section class="giving-discovery"><h2 class="og-display">Community needs</h2><p>Our Ground is not accepting or publishing community needs at this time. Use the official giving options below.</p></section>';
        return;
      }
      personal = account.features?.personal === true;
      root.innerHTML = `<section class="giving-discovery" aria-labelledby="community-needs"><h2 class="og-display" id="community-needs" tabindex="-1">${directory?'Find organizations to support.':'Community needs, reviewed.'}</h2>
        <p>${directory?'Search by city or ZIP to give food, supplies, or time. Individuals and groups can arrange a contribution directly.':'Find a current need from an organization with reviewed access. Arrange your contribution directly with the organization.'}</p>
        <form data-search class="giving-filters"><label>City and state or ZIP code <input name="location" maxlength="100" placeholder="Harrisburg, PA" autocomplete="off"></label>
          <label>Contribution type <select name="type"><option value="">All types</option><option value="food">Food and groceries</option><option value="goods">Goods and supplies</option><option value="volunteer">Volunteer time</option>${directory?'':'<option value="financial">Financial support</option>'}</select></label>
          <label>Item or activity <select name="category"><option value="">All categories</option></select></label>
          <label>Distance <select name="radius"><option value="5">5 miles</option><option value="10" selected>10 miles</option><option value="25">25 miles</option><option value="50">50 miles</option></select></label>
          <button class="og-button og-button--dark" type="submit" id="givingSubmit">Find opportunities</button>
        </form>
        ${personal ? '<button class="giving-preferences og-button og-button--paper" type="button" data-preferences>Use my saved giving preferences</button><p class="giving-note">Optional preferences stay within Our Ground. Check the filters before searching.</p>' : ''}
        <p class="giving-note">Distances are straight-line estimates from the selected city or ZIP center. Results are ordered by distance, expiration date, then stable ID. Leave the location blank to browse verified pathways.</p>
        <p class="giving-note">Try asking Eden: “Find food opportunities near Harrisburg.” Your filters also work without AI.</p><p data-status role="status" aria-live="polite"></p><div data-detail></div><div data-results></div><nav data-pages aria-label="Opportunity results pages"></nav></section>`;
      const form = root.querySelector<HTMLFormElement>('form[data-search]')!;
      const type = form.elements.namedItem('type') as HTMLSelectElement;
      const category = form.elements.namedItem('category') as HTMLSelectElement;
      function categories() {
        const options = opportunityCategories[type.value as ContributionType] ?? [];
        category.replaceChildren(new Option('All categories', ''), ...options.map(c => new Option(label(c), c)));
      }
      type.addEventListener('change', categories, { signal: lifetime.signal });
      form.addEventListener('submit', event => { event.preventDefault(); void search(1); }, { signal: lifetime.signal });
      root.querySelector('[data-preferences]')?.addEventListener('click', async () => {
        try {
          if (!isSignInConfigured() || !(await authClient().auth.getSession()).data.session) { statusText('Sign in to set optional giving preferences in My Account.'); return; }
          const identity = (await authClient().auth.getSession()).data.session?.user.id;
          const data = await apiRequest<PersonalAccount>('org/personal', { signal: lifetime.signal }, true);
          if (disposed || identity !== (await authClient().auth.getSession()).data.session?.user.id) return;
          (form.elements.namedItem('location') as HTMLInputElement).value = data.preferences?.community ?? '';
          const types=data.preferences?.giving_types.filter(t=>[...type.options].some(option=>option.value===t))??[];
          type.value = types[0]??'';
          categories(); statusText(types.length>1?'Your saved types are '+types.join(', ')+'. The first is selected. You can change it before searching.':'Preferences added to the filters. Search when ready.');
        } catch { if (!disposed) statusText('Your preferences could not be loaded. You can choose filters directly.'); }
      }, { signal: lifetime.signal });
      root.addEventListener('click', event => {
        const target = event.target instanceof Element ? event.target : null;
        const page = target?.closest<HTMLButtonElement>('[data-page]');
        if (page) void search(Number(page.dataset.page));
        const open = target?.closest<HTMLButtonElement>('[data-opportunity]');
        if (open) {
          const view=edenGivingContext(),id=open.dataset.opportunity!,index=view?.ids.indexOf(id)??-1;
          setEdenGivingContext(view&&index>=0?{...view,selectedIndex:index+1}:undefined);
          void detail(id);
        }
        if (target?.closest('[data-close-detail]')) {
          setEdenGivingContext();
          root.querySelector('[data-detail]')!.replaceChildren(); history.replaceState(null, '', '/give');
          root.querySelector<HTMLHeadingElement>('#community-needs')?.focus();
        }
      }, { signal: lifetime.signal });
      await search(1);
      if(disposed)return;
      unregisterGiving = registerEdenGiving({execute: async (action, signal) => {
        signal.throwIfAborted();
        if(action.type==='giving-search') {
          (form.elements.namedItem('location') as HTMLInputElement).value=edenCityQuery(action.city);
          type.value=action.contributionType; categories();
          (form.elements.namedItem('radius') as HTMLSelectElement).value=String(action.radius);
          await performEdenVisibleAction('giving-submit','Find giving opportunities','press',signal,async currentSignal=>{await search(1,action,currentSignal);return {status:edenGivingContext()?'done':'unavailable'};});
          const view=edenGivingContext();
          return view ? {status:'done',message:`${view.ids.length} reviewed opportunities shown.`,resultCount:view.ids.length} : {status:'unavailable',message:'The giving search could not be completed.'};
        }
        const view=edenGivingContext(),id=view?.ids[action.index-1];
        if(!id)return {status:'clarify',message:'Choose a current opportunity number.'};
        await performEdenVisibleAction({opportunityId:id},'Open current contribution instructions','press',signal,currentSignal=>detail(id,currentSignal));
        if(!root.querySelector('#opportunity-title'))return {status:'unavailable',message:'That opportunity is no longer available.'};
        setEdenGivingContext({...view!,selectedIndex:action.index});
        return {status:'done',message:'The current contribution instructions are open.'};
      }});
      const id = new URL(location.href).searchParams.get('opportunity');
      if (id && /^[a-f\d-]{36}$/i.test(id)) await detail(id);
    } catch { if (!disposed) root.textContent = 'Reviewed community needs are temporarily unavailable. You can still use the official giving pathways below.'; }
  }
  function statusText(message: string) { const target = root.querySelector('[data-status]'); if (target) target.textContent = message; }
  async function search(page: number, action?: Extract<GivingAction,{type:'giving-search'}>, signal?: AbortSignal) {
    setEdenGivingContext();
    const n = ++generation; controller.abort(); controller = new AbortController();
    root.querySelector('[data-detail]')!.replaceChildren();
    root.querySelector('[data-results]')!.replaceChildren(); root.querySelector('[data-pages]')!.replaceChildren();
    statusText('Looking for current reviewed needs…');
    const form = root.querySelector<HTMLFormElement>('form[data-search]')!;
    const query = new URLSearchParams();
    new FormData(form).forEach((value, key) => { if (String(value).trim()) query.set(key, String(value).trim()); });
    query.set('page', String(page));
    try {
      const result = await apiRequest<SearchResult>((directory?'opportunities/directory?':'opportunities?') + query, { signal: signal ? AbortSignal.any([signal,controller.signal]) : controller.signal });
      if (!current(n) || signal?.aborted) return;
      if(!action&&directory&&page===1&&!query.get('category')&&query.get('type')){
        const city=normalizeEdenCityId(query.get('location'));
        if(city)setEdenGivingContext({cityId:city,contributionType:query.get('type') as ContributionType,radius:Number(query.get('radius')) as 5|10|25|50,ids:result.items.map(r=>r.id)});
      }
      if(action)setEdenGivingContext({cityId:action.city,contributionType:action.contributionType,radius:action.radius,ids:result.items.map(r=>r.id)});
      if(directory)statusText(result.total ? `${result.total} verified contribution ${result.total===1?'pathway':'pathways'}. Page ${page}.` : 'No verified contribution pathways match these filters. Try a wider area or contact a nearby organization.');
      else statusText(result.total ? `${result.total} current reviewed ${result.total === 1 ? 'opportunity' : 'opportunities'}. Page ${page}.` : 'No reviewed opportunities match these filters. Try a wider distance or another contribution type, or explore the official giving pathways below.');
      root.querySelector('[data-results]')!.innerHTML = result.items.map(item => `<article class="giving-result"><p class="og-eyebrow">${esc(label(item.contribution_type))} · ${esc(label(item.category))}${item.kind==='official'?' · Official pathway':''}</p>
        <h3 class="og-display">${esc(item.title)}</h3><p>${esc(item.organization_name)} · ${esc(item.city)}, ${esc(item.state)}</p><p>${esc(item.description)}</p>
        <ul class="giving-reasons">${(item.match_reasons??[]).map(reason => `<li>${esc(reason)}</li>`).join('')}</ul>${item.kind==='official'?'<p>Instructions published by the organization.</p>':`<p>Accepting contributions until ${esc(date(item.expires_at))}.</p>`}
        <button class="og-button og-button--paper" type="button" data-opportunity="${esc(item.id)}">View contribution instructions</button></article>`).join('');
      if(directory&&query.get('location')&&page===1)root.querySelector('[data-results]')!.insertAdjacentHTML('beforeend',directoryContacts(result.inquiries??[],personal,!!result.inquiryUnavailable));
      root.querySelector('[data-pages]')!.innerHTML = `${page > 1 ? `<button class="og-button og-button--paper" type="button" data-page="${page - 1}">Previous page</button>` : ''}${page * 20 < result.total ? `<button class="og-button og-button--paper" type="button" data-page="${page + 1}">Next page</button>` : ''}`;
    } catch (error) { if (current(n)) statusText(error instanceof Error ? error.message : 'Could not load community needs. Please try again.'); }
  }
  async function detail(id: string, signal?: AbortSignal) {
    const n = ++generation; controller.abort(); controller = new AbortController();
    const target = root.querySelector<HTMLElement>('[data-detail]')!;
    target.textContent = 'Loading current contribution instructions…';
    try {
      const item = await apiRequest<Opportunity>((directory?'opportunities/directory/':'opportunities/') + encodeURIComponent(id), { signal: signal ? AbortSignal.any([signal,controller.signal]) : controller.signal });
      if (!current(n) || signal?.aborted) return;
      history.replaceState(null, '', '/give?opportunity=' + encodeURIComponent(id));
      if(item.kind==='official') {
        target.innerHTML=officialDetail(item,personal);
        target.querySelector<HTMLElement>('h3')!.focus();
        return;
      }
      target.innerHTML = `<section class="giving-detail" aria-labelledby="opportunity-title"><button class="og-button og-button--paper" type="button" data-close-detail>Close opportunity</button>
        <h3 class="og-display" id="opportunity-title" tabindex="-1">${esc(item.title)}</h3><p>${esc(item.organization_name)} · ${esc(item.city)}, ${esc(item.state)}</p><p>${esc(item.description)}</p>
        <h4>How to contribute</h4><p>${esc(item.instructions)}</p><p><strong>Requirements:</strong> ${esc(item.requirements || 'No additional requirements listed. Confirm with the organization.')}</p>
        <p><strong>Restrictions:</strong> ${esc(item.restrictions || 'No additional restrictions listed. Confirm before contributing.')}</p>
        <p>Ends ${esc(date(item.expires_at))}. Reviewed ${esc(date(item.reviewed_at))}. Review confirms publication approval; it is not a guarantee of need, acceptance, or tax treatment.</p>
        ${item.contribution_url ? `<a class="og-button og-button--dark" href="${esc(item.contribution_url)}" rel="external noopener noreferrer">Continue to the organization's official site</a><p>You will leave Our Ground. Verify the destination and contribution details before proceeding.</p>` : ''}
        <a class="og-text-link" href="/resources/${esc(item.service_id)}">View the public listing and source</a>
        ${personal ? `<button class="og-button og-button--paper" type="button" data-save-kind="opportunity" data-save-id="${esc(item.id)}" data-save-destination="/give?opportunity=${esc(item.id)}">Save opportunity</button>` : ''}
        ${reports?`<details><summary>Report an issue with this opportunity</summary><form data-report><label>Reason <select name="reason"><option value="outdated">Outdated need</option><option value="unsafe_link">Unsafe contribution link</option><option value="misleading">Misleading information</option><option value="other">Another issue</option></select></label>
        <label>Public information to review <textarea name="description" maxlength="500" rows="3"></textarea></label><p>Please do not include private or sensitive information.</p><button class="og-button og-button--dark" type="submit">Send report</button><p role="status" data-report-status></p></form></details>`:'<a class="og-text-link" href="mailto:ourground-support@googlegroups.com">Report a correction</a>'}</section>`;
      target.querySelector<HTMLElement>('h3')!.focus();
      target.querySelector<HTMLFormElement>('form')?.addEventListener('submit', async event => {
        event.preventDefault(); const form = event.currentTarget as HTMLFormElement;
        const button = form.querySelector<HTMLButtonElement>('button')!, message = form.querySelector('[data-report-status]')!;
        button.disabled = true;
        try { await apiRequest('opportunities/' + encodeURIComponent(id) + '/report', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))), signal: controller.signal }); if (current(n)) message.textContent = 'Report received for human review. Thank you.'; }
        catch { if (current(n)) { message.textContent = 'The report could not be sent. Please try again.'; button.disabled = false; } }
      });
    } catch (error) { if (current(n)) target.textContent = error instanceof Error ? error.message : 'This opportunity is no longer available.'; }
  }
  return () => { disposed = true; generation++; controller.abort(); lifetime.abort(); unregisterGiving(); stopIdentity(); root.replaceChildren(); };
}
