import { validateAccountIntent, type AccountIntent, type SaveKind } from '../shared/account-intent.ts';
import { authClient, isSignInConfigured } from './backend-client';
import { apiRequest, BackendError } from './api-client';
const key='ourground.account.intent';
export function queuedAccountIntent(consume=false):AccountIntent|null{
 try{const raw=sessionStorage.getItem(key);if(consume)sessionStorage.removeItem(key);const v=JSON.parse(raw??'null');
  return v&&v.origin===location.origin&&Number.isFinite(v.at)&&Date.now()>=v.at&&Date.now()-v.at<300000?validateAccountIntent(v.intent):null;
 }catch{return null;}
}
export async function savePublicItem(kind:SaveKind,id:string,destination:string):Promise<'saved'|'signin'>{
 const intent=validateAccountIntent({destination,save:{kind,id}});if(!intent)throw new Error('This item cannot be saved.');
 if(!isSignInConfigured())throw new Error('Sign-in is unavailable here. You can still browse community resources.');
 const {data}=await authClient().auth.getSession();
 if(!data.session){sessionStorage.setItem(key,JSON.stringify({origin:location.origin,at:Date.now(),intent}));location.assign('/account');return 'signin';}
 await apiRequest('org/personal/save',{method:'POST',body:JSON.stringify(intent.save)},true);return 'saved';
}
export function initializeSaveActions(){
 let enabled = false;
 const reveal = () => document.querySelectorAll<HTMLElement>('[data-personal-feature]').forEach(el => { el.hidden = !enabled; });
 new MutationObserver(reveal).observe(document.body, { childList: true, subtree: true });
 void apiRequest<{features?:{personal:boolean}}>('org/status').then(status => { enabled = status.features?.personal === true; reveal(); }).catch(() => {});
 document.addEventListener('click',event=>{
  const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button[data-save-kind]'):null;
  if(!button||button.disabled)return;const kind=button.dataset.saveKind as SaveKind,id=button.dataset.saveId??'',destination=button.dataset.saveDestination??'';
  button.disabled=true;const label=button.textContent;
  void savePublicItem(kind,id,destination).then(result=>{if(button.isConnected)button.textContent=result==='saved'?'Saved to My Account':'Opening sign in…';})
   .catch(error=>{if(!button.isConnected)return;button.textContent=label;let status=button.parentElement?.querySelector<HTMLElement>('[data-save-status]');
    if(!status){status=document.createElement('p');status.dataset.saveStatus='';status.setAttribute('role','status');button.after(status);}status.textContent=error instanceof BackendError||error instanceof Error?error.message:'Could not save this item.';
   }).finally(()=>{button.disabled=false;});
 });
}
