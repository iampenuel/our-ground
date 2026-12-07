import { apiRequest } from './api-client';
import { authClient } from './backend-client';
import { escapeHtml as esc } from './ui';
import { focusedDialog } from './focused-dialog';
import type { PersonalAccount, PersonalPreferences } from '../shared/personal-account.ts';
const interests=[['find','Find support','Discover and save community resources.'],['give','Give support','Find meaningful opportunities to give.'],['represent','Represent an organization',"Follow public listings for your organization."]];
const defaults:PersonalPreferences={interests:[],community:'',giving_types:[],onboarding:'dismissed',notifications:false};
function interestRows(p:PersonalPreferences){return interests.map(([value,label,description])=>`<label class="interest-row"><input type="checkbox" name="interest" value="${value}" ${p.interests.includes(value as never)?'checked':''}><span>${label}<small>${description}</small></span></label>`).join('');}
function values(form:HTMLFormElement,p:PersonalPreferences):PersonalPreferences{const f=new FormData(form);return {...p,interests:f.getAll('interest') as PersonalPreferences['interests'],community:String(f.get('community')??p.community),giving_types:f.has('full')?f.getAll('giving_type').map(String):p.giving_types,notifications:f.has('full')?f.has('notifications'):p.notifications,onboarding:'completed'};}
let closeModal:(()=>void)|undefined;
export function clearPersonalAccount(){closeModal?.();closeModal=undefined;document.querySelector('#personalWorkspace')?.replaceChildren();}
export function renderPersonalAccount(root:HTMLElement,data:PersonalAccount,refresh:()=>Promise<void>,onboarding=false,signal?:AbortSignal,managementEnabled=true){
 const p=data.preferences??defaults;
 root.innerHTML=`<nav class="account-actions" aria-label="Account sections"><a href="#savedResources">Saved resources</a><a href="#preferences">Preferences &amp; privacy</a>${managementEnabled?'<a href="#recordsTitle">Organization access</a>':''}</nav>
 ${(['resource','organization','opportunity'] as const).filter(kind=>kind!=='opportunity'||managementEnabled||data.saved.some(item=>item.kind===kind)).map((kind,i)=>`<section class="account-records" id="${i===0?'savedResources':'saved-'+kind}"><h2>Saved ${kind==='opportunity'?'giving opportunities':kind+'s'}</h2><ul class="personal-saved">${data.saved.filter(x=>x.kind===kind).map(x=>`<li><span>${x.available&&x.href?`<a href="${esc(x.href)}">${esc(x.title)}</a>`:esc(x.title)}</span><button class="secondary-button" type="button" data-remove="${x.id}" data-kind="${x.kind}">Remove<span class="visually-hidden"> ${esc(x.title)}</span></button></li>`).join('')||`<li>No saved ${kind==='opportunity'?'opportunities':kind+'s'} yet. ${kind==='opportunity'?'<a href="/give">Explore ways to give.</a>':'<a href="/support">Find support near you.</a>'}</li>`}</ul></section>`).join('')}
 <section class="account-records" id="preferences"><h2>Make Our Ground yours.</h2><p>Optional interests help you organize your account. They never grant organization access.</p><form id="personalPreferences" class="record-form"><input type="hidden" name="full" value="true"><fieldset><legend>How would you like to use Our Ground?</legend>${interestRows(p)}</fieldset><label>Preferred community (optional)<input name="community" maxlength="80" value="${esc(p.community)}" placeholder="City and state"><small>Please use a community, not a home address.</small></label><fieldset><legend>Giving interests (optional)</legend>${[['food','Food and groceries'],['goods','Goods and supplies'],['volunteer','Volunteer time'],['financial','Financial support']].map(([v,label])=>`<label><input type="checkbox" name="giving_type" value="${v}" ${p.giving_types.includes(v)?'checked':''}> ${label}</label>`).join('')}</fieldset><label ${managementEnabled?"":"hidden"}><input type="checkbox" name="notifications" ${p.notifications?'checked':''}> Show in-app updates about my organization submissions</label><p>Your preferences and saved history stay out of Eden’s AI requests.</p><button class="search-button">Save preferences</button></form><p id="personalStatus" role="status"></p></section>
 <section class="account-records" ${managementEnabled||data.notifications.length?"":"hidden"}><h2>Updates</h2>${data.notifications.length?`<ul>${data.notifications.map(n=>`<li>${esc(n.message)} <time>${esc(new Date(n.created_at).toLocaleDateString())}</time></li>`).join('')}</ul><button class="secondary-button" id="readNotifications">Mark updates read</button>`:'<p>No account updates. You can enable in-app updates in preferences.</p>'}</section>
 <section class="account-records"><h2>Account &amp; privacy</h2><p>Download your private preferences and saved-item references, or request account deletion. Deletion removes these immediately and ends your access. An operator completes identity deletion and reviews required organization history.</p><div class="account-actions"><button class="secondary-button" id="exportPersonal">Download my account data</button><button class="secondary-button" id="closePersonal">Request account deletion</button><a href="/privacy">Read the privacy policy</a></div></section>`;
 const status=root.querySelector<HTMLElement>('#personalStatus')!;
 const act=async(button:HTMLButtonElement,operation:()=>Promise<unknown>)=>{button.disabled=true;try{await operation();if(root.isConnected&&!signal?.aborted)await refresh();}catch(e){status.textContent=e instanceof Error?e.message:'Please try again.';}finally{button.disabled=false;}};
 root.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(b=>b.onclick=()=>void act(b,()=>apiRequest('org/personal/remove',{signal,method:'POST',body:JSON.stringify({id:b.dataset.remove,kind:b.dataset.kind})},true)));
 const form=root.querySelector<HTMLFormElement>('#personalPreferences')!;
 form.onsubmit=e=>{e.preventDefault();void act(form.querySelector('button')!,()=>apiRequest('org/personal/preferences',{signal,method:'PUT',body:JSON.stringify(values(form,p))},true));};
 const mark=root.querySelector<HTMLButtonElement>('#readNotifications');if(mark)mark.onclick=()=>void act(mark,()=>apiRequest('org/personal/notifications/read',{signal,method:'POST',body:'{}'},true));
 root.querySelector<HTMLButtonElement>('#exportPersonal')!.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='our-ground-account.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 root.querySelector<HTMLButtonElement>('#closePersonal')!.onclick=()=>{
  const m=focusedDialog('Request account deletion.',`<p>Your saved items, preferences and notifications will be removed immediately. Your access will end. Required review history may remain under our retention policy until operator review.</p><form><label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autocomplete="off"></label><p role="status"></p><div class="dialog-actions"><button type="button" class="secondary-button" data-cancel>Keep my account</button><button class="search-button">Request deletion</button></div></form>`);closeModal=m.close;
  m.dialog.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=m.close;
  m.dialog.querySelector('form')!.onsubmit=e=>{e.preventDefault();const b=m.dialog.querySelector<HTMLButtonElement>('button[type="submit"],button.search-button')!;b.disabled=true;
   void apiRequest('org/personal/close',{signal,method:'POST',body:'{"confirmation":"DELETE"}'},true).then(async()=>{await authClient().auth.signOut({scope:'local'});m.close();location.replace('/account?closed=1');}).catch(e=>{m.dialog.querySelector('[role="status"]')!.textContent=e.message;b.disabled=false;});};
 };
 if(onboarding&&!data.preferences){
  const m = focusedDialog('Make Our Ground yours.', `
    <p>How would you like to use Our Ground? Choose any interests, or skip this step.</p>
    <form><fieldset><legend class="visually-hidden">Optional interests</legend>${interestRows(defaults)}</fieldset>
      <p class="entry-note">You can change your preferences anytime.</p><p role="status"></p>
      <div class="dialog-actions"><button class="search-button">Continue</button>
      <button class="secondary-button" type="button" data-skip>Not now</button></div>
    </form>`, {entry:true, onDismiss:()=>void save(defaults)});
  closeModal = m.close;
  const form = m.dialog.querySelector('form')!;
  let saving = false;
  async function save(preferences:PersonalPreferences) {
    if (saving) return;
    saving = true;
    const controls = form.querySelectorAll<HTMLInputElement|HTMLButtonElement>('input,button');
    controls.forEach(control=>control.disabled=true);
    const message = form.querySelector<HTMLElement>('[role="status"]')!;
    message.textContent = 'Saving preferences…';
    try {
      await apiRequest('org/personal/preferences',{signal,method:'PUT',body:JSON.stringify(preferences)},true);
      if (signal?.aborted) return;
      m.close();
      await refresh();
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : 'Could not save preferences. Please try again.';
    } finally {
      controls.forEach(control=>control.disabled=false);
      saving = false;
    }
  }
  form.onsubmit = event => { event.preventDefault(); void save(values(form, defaults)); };
  form.querySelector<HTMLButtonElement>('[data-skip]')!.onclick = () => void save(defaults);
 }
}
