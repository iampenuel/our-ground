import { emailSelfServiceEnabled } from '../shared/account-entry.ts';
import { validateAccountIntent, type AccountIntent } from '../shared/account-intent.ts';
import { exactAuthOrigins, googleCallbackCode, googleOAuthOptions, loopbackUrl, validGoogleFlowId, validAuthConfiguration, withoutProviderCredentials } from '../shared/auth-security';
import type { PendingGoogle } from '../shared/auth-security';
import { createClient, type AuthChangeEvent, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { apiRequest, BackendError } from './api-client';
export { apiRequest, BackendError };
export type { CurrentAccount } from '../shared/contracts';

let client: SupabaseClient | undefined;
const pendingGoogleKey='ourground.google.pkce.pending';
function fixtureBrowser() { return import.meta.env.MODE==='local-fixture' && loopbackUrl(window.location.origin); }
export function isSignInConfigured() {
  return validAuthConfiguration(import.meta.env.VITE_SUPABASE_URL??'',import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY??'',fixtureBrowser());
}
export function isGoogleSignInConfigured() {
  return isSignInConfigured() && !fixtureBrowser() && import.meta.env.VITE_GOOGLE_AUTH_ENABLED==='true'
    && exactAuthOrigins(import.meta.env.VITE_ACCOUNT_ALLOWED_ORIGINS).includes(window.location.origin);
}
const emailLinkKey='ourground.email.pkce.pending';
type EmailFlow = {kind:'register'|'recover'; flowId?:string};
let emailFlow:EmailFlow|undefined;
export async function beginEmailLink(kind:'register'|'recover',email:string,password:string) {
  if(!emailSelfServiceEnabled||!isGoogleSignInConfigured()||emailFlow)throw Error('Email sign-in is unavailable.');
  const flow:EmailFlow={kind};
  emailFlow=flow;sessionStorage.removeItem(pendingGoogleKey);
  const callback=location.origin+'/auth/callback';
  try {
    const result=kind==='register'
      ? await authClient().auth.signUp({email,password,options:{emailRedirectTo:callback}})
      : await authClient().auth.resetPasswordForEmail(email,{redirectTo:callback});
    if(result.error)throw result.error;
    if(result.data&&'session' in result.data&&result.data.session)return true;
    if(!validGoogleFlowId(flow.flowId))throw Error('Could not match this email request.');
    localStorage.setItem(emailLinkKey,JSON.stringify({origin:location.origin,kind,flowId:flow.flowId,startedAt:Date.now(),nonce:crypto.randomUUID()}));
    return false;
  }finally{emailFlow=undefined;}
}
export function clearCompletedEmailRequest() {
  localStorage.removeItem(emailLinkKey);
}
const sessionStorageAdapter={
  getItem(key:string) { const value=window.localStorage.getItem(key);if(value===null)return null;const cleaned=withoutProviderCredentials(value);if(cleaned!==value)window.localStorage.setItem(key,cleaned);return cleaned; },
  setItem(key:string,value:string) { window.localStorage.setItem(key,withoutProviderCredentials(value));
    // The SDK returns no flow ID from recovery. Remember only its per-request slot ID.
    if(emailFlow){const slot=/-flow-([A-Za-z0-9_-]{8,64})-code-verifier$/.exec(key);if(slot)emailFlow.flowId=slot[1];} },
  removeItem(key:string) { window.localStorage.removeItem(key); }
};
export function authClient() {
  if (!isSignInConfigured()) throw new Error('Organization sign-in is not configured. You can still search for support.');
  client ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: false, persistSession: true, autoRefreshToken: true, storage:sessionStorageAdapter }
  });
  return client;
}
export async function requestEmailCode(email: string): Promise<{ message: string }> {
  return apiRequest('org/auth/email', { method: 'POST', body: JSON.stringify({ email: email.trim() }) });
}
export async function verifyEmailCode(email: string, code: string): Promise<void> {
  if (!/^[0-9]{6,8}$/.test(code.trim())) throw new Error('Enter the verification code from your email.');
  const { data, error } = await authClient().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error || !data.session || !data.user?.email_confirmed_at) throw new Error('That code could not be verified or has expired. Request a new code and try again.');
}
export async function signInWithGoogle(requestAccess: boolean | AccountIntent = false, signal?:AbortSignal):Promise<void> {
  if(!isGoogleSignInConfigured())throw new Error('Google sign-in is not configured for this address.');
  // OAuth initiation builds a URL locally even when the provider is paused. Check its
  // public configuration on user action before sending the browser away from its guest exit.
  try {
    const timeout = AbortSignal.timeout(8000);
    const response = await fetch(new URL('/auth/v1/settings',import.meta.env.VITE_SUPABASE_URL), {
      headers:{apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}, credentials:'omit',
      redirect:'error', cache:'no-store', referrerPolicy:'no-referrer', signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
    });
    if (!response.ok || (await response.json()).external?.google !== true) throw Error();
  } catch { throw new Error('Sign-in is temporarily unavailable. You can try again or continue as a guest.'); }
  try {
    const {data,error}=await authClient().auth.signInWithOAuth(googleOAuthOptions(window.location.origin,exactAuthOrigins(import.meta.env.VITE_ACCOUNT_ALLOWED_ORIGINS),isGoogleSignInConfigured()));
    if(error||!data.url||!validGoogleFlowId(data.flowId))throw new Error('Could not begin Google sign-in.');
    const target=new URL(data.url),authOrigin=new URL(import.meta.env.VITE_SUPABASE_URL).origin;
    if(target.origin!==authOrigin||target.pathname!=='/auth/v1/authorize'||target.searchParams.get('provider')!=='google'||target.searchParams.get('redirect_to')!==window.location.origin+'/auth/callback'||target.searchParams.get('code_challenge_method')!=='s256'||!target.searchParams.get('code_challenge'))throw new Error('The sign-in destination could not be verified.');
    // The SDK stores verifiers for all tabs in localStorage. Keep this tab's
    // specific flow ID out of the URL and use it for the matching exchange.
    const pending: PendingGoogle = {
      origin: window.location.origin, startedAt: Date.now(), nonce: crypto.randomUUID(),
      flowId: data.flowId, requestAccess: requestAccess === true,
      intent: typeof requestAccess === 'object' ? validateAccountIntent(requestAccess) ?? undefined : undefined,
    };
    signal?.throwIfAborted();
    window.sessionStorage.setItem(pendingGoogleKey, JSON.stringify(pending));
    window.location.assign(target.href);
  } catch { window.sessionStorage.removeItem(pendingGoogleKey);throw new Error('Google sign-in could not be started. Please try again.'); }
}
/** Only the locally initiated PKCE callback may exchange a code; return is fixed. */
export async function finishAuthCallback(): Promise<AccountIntent | 'password-recovery' | void> {
  const url=new URL(window.location.href);
  let pending:PendingGoogle|null=null;
  try { pending=JSON.parse(window.sessionStorage.getItem(pendingGoogleKey)??'null'); }catch{ /* Missing or corrupted state fails closed. */ }
  const callback=url.pathname.replace(/\/$/,'')==='/auth/callback';
  const hasAuthFields=[...url.searchParams.keys(),...new URLSearchParams(url.hash.slice(1)).keys()].some(k=>['code','token','token_hash','access_token','refresh_token','error','error_description','next','redirect','redirect_to','return_to'].includes(k));
  if(!callback&&!hasAuthFields)return;
  // Scrub credentials/error details before any exchange, rendering, or further requests.
  window.history.replaceState(null,'','/account');
  window.sessionStorage.removeItem(pendingGoogleKey);
  if(callback && !pending && isGoogleSignInConfigured()){
    let link: (PendingGoogle & {kind:string})|null=null;
    try{link=JSON.parse(localStorage.getItem(emailLinkKey)??'null');}catch{/* No matching email request. */}
    if(link&&['register','recover'].includes(link.kind)&&validGoogleFlowId(link.flowId)&&link.origin===url.origin&&Number.isFinite(link.startedAt)&&Date.now()>=link.startedAt&&Date.now()-link.startedAt<3600000){
      const code=googleCallbackCode(url,link,true,Date.now(),3600000);
      if(code){
        const {data,error}=await authClient().auth.exchangeCodeForSession(code,{flowId:link.flowId});
        if(error||!data.session||!data.user?.email_confirmed_at)throw Error('This email link is invalid or expired. Request a new link in this browser.');
        localStorage.removeItem(emailLinkKey);
        return link.kind==='recover'&&'redirectType' in data&&data.redirectType==='recovery'?'password-recovery':{destination:'/account'};
      }
    }
  }
  let code:string|null;
  try { code=googleCallbackCode(url,pending,isGoogleSignInConfigured()); }
  catch {
    // Only restore the local, bounded organization intent on a failed callback.
    if (callback && pending?.origin === url.origin && pending.requestAccess === true
      && Date.now() >= pending.startedAt && Date.now() - pending.startedAt < 300000)
      window.history.replaceState(null, '', '/account?intent=request');
    if (url.searchParams.get('error') === 'access_denied' || new URLSearchParams(url.hash.slice(1)).get('error') === 'access_denied')
      throw new Error('Google sign-in was canceled. You can try again or continue as a guest.');
    throw new Error('This sign-in request is invalid, expired, or was opened in another browser. Start sign-in again.');
  }
  if(!code)return;
  if (pending?.requestAccess === true) window.history.replaceState(null, '', '/account?intent=request');
  try {
    const {data, error} = await authClient().auth.exchangeCodeForSession(code, pending?.flowId ? {flowId:pending.flowId} : undefined);
    if (error || !data.session) throw new Error('Missing session');
    return validateAccountIntent(pending?.intent) ?? { destination: pending?.requestAccess ? '/account?intent=request' : '/account' };
  }
  catch { throw new Error('This sign-in request is invalid or expired. Start sign-in again.'); }
}
export async function signOutAccount(): Promise<void> {
  window.sessionStorage.removeItem(pendingGoogleKey);
  let failed = false;
  try { await apiRequest('org/session/logout', { method: 'POST', body: '{}' }, true); }
  catch (error) { if (!(error instanceof BackendError && error.status === 401)) failed = true; }
  try {
    // The SDK clears its local session and notifies other tabs, including when
    // the provider cannot be reached. The server also revokes this session ID.
    const { error } = await authClient().auth.signOut({ scope: 'local' });
    if (error) failed = true;
  } catch { failed = true; }
  if (failed) throw new Error('Signed out on this device. The session could not be fully confirmed with the server. Please try again later.');
}
export function onSessionChange(listener: (event: AuthChangeEvent, session: Session | null) => void): () => void {
  if (!isSignInConfigured()) return () => {};
  let active = true;
  const { data } = authClient().auth.onAuthStateChange((event, session) => {
    // Session subscribers must not await SDK calls while its internal lock is held.
    queueMicrotask(() => { if (active) listener(event, session); });
  });
  return () => { active = false; data.subscription.unsubscribe(); };
}

/** A different account may sign in in a second tab without a SIGNED_OUT event. */
export function onAccountIdentityChange(listener: (signedIn: boolean) => void): () => void {
  let lastUser: string | null | undefined;
  return onSessionChange((event, session) => {
    const user = session?.user.id ?? null;
    const changed = lastUser !== undefined && user !== lastUser;
    lastUser = user;
    if (changed || event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) {
      listener(user !== null);
    }
  });
}
